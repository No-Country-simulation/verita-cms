import { describe, it, expect } from 'vitest';
import { overviewCsv, breakdownCsv } from './unified-csv';
import { overviewFixture, breakdownsFixture } from './unified-fixtures';
describe('unified CSV equivalence', () => {
  it('exports backend precision and unknown reasons with scope and cuts', () => {
    const data = overviewFixture();
    const csv = overviewCsv(data, 'summary').content;
    expect(csv).toContain('"9007199254740993"');
    expect(csv).toContain('ZERO_DENOMINATOR');
    expect(csv).toContain('OUTSIDE_COVERAGE');
    expect(csv).toContain(data.range.from);
    expect(csv).toContain('closingCut');
    expect(csv).not.toContain('9007199254740992');
  });
  it('does not sum inventory cuts and does not average CTR', () => {
    const csv = overviewCsv(overviewFixture(), 'daily').content;
    expect(csv).toContain('NO_CUT');
    expect(csv).toContain('"2026-10-31"');
    const data = breakdownsFixture();
    data.categories.items[0].name = ' =WEBSERVICE("bad")';
    const rows = breakdownCsv(data, 'categories').content;
    expect(rows).toContain("' =WEBSERVICE");
    expect(rows).toContain('166.666666666667');
    expect(rows).toContain('grupos_totales');
  });
});
