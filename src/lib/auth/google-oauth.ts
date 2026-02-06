import * as http from 'node:http';
import * as crypto from 'node:crypto';
import { exec } from 'node:child_process';
import { platform } from 'node:os';

import { AuthError } from '../../utils/errors.js';

export interface GoogleCredentials {
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
}

interface GoogleOAuthOptions {
  clientId: string;
  clientSecret: string;
}

const REDIRECT_PORT = 3847;
const REDIRECT_URI = `http://localhost:${REDIRECT_PORT}/callback`;
const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SCOPE = 'https://www.googleapis.com/auth/drive.file';

export class GoogleOAuth {
  private clientId: string;
  private clientSecret: string;

  constructor(options: GoogleOAuthOptions) {
    this.clientId = options.clientId;
    this.clientSecret = options.clientSecret;
  }

  /**
   * Full OAuth2 authorization code flow:
   * 1. Start a local HTTP server on :3847
   * 2. Open the browser to Google's consent page
   * 3. Wait for the redirect with the auth code
   * 4. Exchange the code for access + refresh tokens
   */
  async authenticate(): Promise<GoogleCredentials> {
    const authCode = await this.waitForAuthCode();
    return this.exchangeCodeForTokens(authCode);
  }

  /**
   * Exchange a refresh token for a new access token.
   * Call this when the stored access token has expired.
   */
  async refreshAccessToken(refreshToken: string): Promise<GoogleCredentials> {
    const params = new URLSearchParams({
      client_id: this.clientId,
      client_secret: this.clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    });

    const response = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      throw new AuthError(`Failed to refresh Google access token: ${errorBody}`);
    }

    const data = (await response.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in: number;
    };

    const expiresAt = new Date(Date.now() + data.expires_in * 1000).toISOString();

    return {
      accessToken: data.access_token,
      // Google sometimes returns a new refresh token; fall back to the old one
      refreshToken: data.refresh_token ?? refreshToken,
      expiresAt,
    };
  }

  /**
   * Check whether stored credentials have expired (with 5-minute buffer).
   */
  static isExpired(expiresAt: string): boolean {
    const expiry = new Date(expiresAt).getTime();
    const buffer = 5 * 60 * 1000; // 5 minutes
    return Date.now() >= expiry - buffer;
  }

  // ---------------------------------------------------------------
  // Internals
  // ---------------------------------------------------------------

  private buildAuthUrl(state: string): string {
    const params = new URLSearchParams({
      client_id: this.clientId,
      redirect_uri: REDIRECT_URI,
      response_type: 'code',
      scope: SCOPE,
      access_type: 'offline',
      prompt: 'consent',
      state,
    });

    return `${AUTH_URL}?${params.toString()}`;
  }

  private waitForAuthCode(): Promise<string> {
    return new Promise<string>((resolve, reject) => {
      // CSRF protection
      const state = crypto.randomBytes(16).toString('hex');

      const server = http.createServer((req, res) => {
        if (!req.url) {
          res.writeHead(404);
          res.end();
          return;
        }

        const parsed = new URL(req.url, `http://localhost:${REDIRECT_PORT}`);

        if (parsed.pathname !== '/callback') {
          res.writeHead(404);
          res.end('Not found');
          return;
        }

        const error = parsed.searchParams.get('error');
        if (error) {
          res.writeHead(200, { 'Content-Type': 'text/html' });
          res.end(failurePage(error));
          cleanup();
          reject(new AuthError(`Google OAuth error: ${error}`));
          return;
        }

        const returnedState = parsed.searchParams.get('state');
        if (returnedState !== state) {
          res.writeHead(400, { 'Content-Type': 'text/html' });
          res.end(failurePage('State mismatch — possible CSRF attack'));
          cleanup();
          reject(new AuthError('OAuth state mismatch'));
          return;
        }

        const code = parsed.searchParams.get('code');
        if (!code) {
          res.writeHead(400, { 'Content-Type': 'text/html' });
          res.end(failurePage('No authorization code received'));
          cleanup();
          reject(new AuthError('No authorization code received from Google'));
          return;
        }

        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(successPage());
        cleanup();
        resolve(code);
      });

      // 5-minute timeout
      const timeout = setTimeout(() => {
        cleanup();
        reject(new AuthError('OAuth authentication timed out after 5 minutes'));
      }, 5 * 60 * 1000);

      const cleanup = () => {
        clearTimeout(timeout);
        server.close();
      };

      server.on('error', (err) => {
        cleanup();
        if ((err as NodeJS.ErrnoException).code === 'EADDRINUSE') {
          reject(new AuthError(
            `Port ${REDIRECT_PORT} is already in use. ` +
            'Close the application using that port and try again.',
          ));
        } else {
          reject(new AuthError(`Failed to start OAuth callback server: ${err.message}`));
        }
      });

      server.listen(REDIRECT_PORT, () => {
        const authUrl = this.buildAuthUrl(state);
        console.log(`Open this URL in your browser to authenticate:\n`);
        console.log(`  ${authUrl}\n`);

        this.openBrowser(authUrl);
      });
    });
  }

  private async exchangeCodeForTokens(code: string): Promise<GoogleCredentials> {
    const params = new URLSearchParams({
      client_id: this.clientId,
      client_secret: this.clientSecret,
      code,
      grant_type: 'authorization_code',
      redirect_uri: REDIRECT_URI,
    });

    const response = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      throw new AuthError(`Failed to exchange authorization code: ${errorBody}`);
    }

    const data = (await response.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in: number;
      token_type: string;
    };

    if (!data.refresh_token) {
      throw new AuthError(
        'No refresh token received from Google. ' +
        'Revoke app access at https://myaccount.google.com/permissions and try again.',
      );
    }

    const expiresAt = new Date(Date.now() + data.expires_in * 1000).toISOString();

    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt,
    };
  }

  private openBrowser(targetUrl: string): void {
    const plat = platform();

    let command: string;
    if (plat === 'darwin') {
      command = `open "${targetUrl}"`;
    } else if (plat === 'win32') {
      // Windows `start` needs empty title quoted first
      command = `start "" "${targetUrl}"`;
    } else {
      command = `xdg-open "${targetUrl}"`;
    }

    exec(command, () => {
      // Silently ignore errors — user can open the URL manually
    });
  }
}

function successPage(): string {
  return `<!DOCTYPE html>
<html>
<head><title>loadout — Authenticated</title>
<style>
  body { font-family: -apple-system, system-ui, sans-serif; display: flex;
         justify-content: center; align-items: center; height: 100vh; margin: 0;
         background: #f5f5f5; }
  .card { background: white; padding: 2rem 3rem; border-radius: 12px;
          box-shadow: 0 2px 8px rgba(0,0,0,0.1); text-align: center; }
  h1 { color: #22c55e; }
</style></head>
<body>
  <div class="card">
    <h1>Authenticated!</h1>
    <p>You can close this tab and return to loadout.</p>
  </div>
</body></html>`;
}

function failurePage(reason: string): string {
  return `<!DOCTYPE html>
<html>
<head><title>loadout — Authentication Failed</title>
<style>
  body { font-family: -apple-system, system-ui, sans-serif; display: flex;
         justify-content: center; align-items: center; height: 100vh; margin: 0;
         background: #f5f5f5; }
  .card { background: white; padding: 2rem 3rem; border-radius: 12px;
          box-shadow: 0 2px 8px rgba(0,0,0,0.1); text-align: center; }
  h1 { color: #ef4444; }
</style></head>
<body>
  <div class="card">
    <h1>Authentication Failed</h1>
    <p>${reason}</p>
    <p>You can close this tab and try again.</p>
  </div>
</body></html>`;
}
