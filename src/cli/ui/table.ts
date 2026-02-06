import Table from 'cli-table3';

export function createTable(head: string[], rows: string[][]): string {
  const table = new Table({
    head,
    style: { head: ['cyan'], border: ['gray'] },
  });

  for (const row of rows) {
    table.push(row);
  }

  return table.toString();
}
