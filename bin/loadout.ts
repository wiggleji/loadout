// Suppress punycode deprecation warning from googleapis internals.
// Must run before any imports that pull in googleapis, so we use dynamic import.
const originalEmitWarning = process.emitWarning;
process.emitWarning = ((warning: string | Error, ...args: unknown[]) => {
  if (typeof warning === 'string' && warning.includes('punycode')) return;
  if (warning instanceof Error && warning.message.includes('punycode')) return;
  return (originalEmitWarning as Function).call(process, warning, ...args);
}) as typeof process.emitWarning;

const { run } = await import('../src/cli/index.js');
run(process.argv);
