import { describe, expect, it } from 'vitest';
import { intentionalTabstripOverflow, type TabstripOverflow } from '../helpers/responsive-bounds';

const strip: TabstripOverflow = { recognized: true, overflowX: 'auto', direction: 'row', transform: 'none',
  viewportWidth: 320, left: 13, right: 307, clientWidth: 294, scrollWidth: 950, padding: 14, tabWidth: 140, labelFits: true };

describe('responsive overflow oracle boundaries', () => {
  it('allows offscreen tabs only inside the known bounded horizontal scrollport', () => {
    expect(intentionalTabstripOverflow(strip)).toBe(true);
    expect(intentionalTabstripOverflow({ ...strip, overflowX: 'scroll' })).toBe(true);
  });
  it.each([
    null, { ...strip, recognized: false }, { ...strip, overflowX: 'hidden' },
    { ...strip, overflowX: 'clip' }, { ...strip, overflowX: 'visible' },
    { ...strip, direction: 'column' }, { ...strip, transform: 'matrix(1, 0, 0, 1, 10, 0)' },
    { ...strip, left: -20 }, { ...strip, right: 340 },
    { ...strip, clientWidth: 400 }, { ...strip, scrollWidth: 294 },
    { ...strip, tabWidth: 300 }, { ...strip, labelFits: false },
    { ...strip, viewportWidth: NaN }, { ...strip, scrollWidth: Infinity },
    { ...strip, clientWidth: 0 }, { ...strip, tabWidth: 0 }, { ...strip, padding: -1 },
  ])('still rejects genuine clipping, transforms, unscrollable regions or invalid geometry %#', value => {
    expect(intentionalTabstripOverflow(value)).toBe(false);
  });
});
