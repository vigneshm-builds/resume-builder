import { afterEach, expect, it, vi } from 'vitest';
import { slowTransfer, wantsStill } from '../src/ui/Hero';

afterEach(() => vi.unstubAllGlobals());
it.each([
  [8,8,10,false,false,false], [4,8,10,false,false,true], [8,2,10,false,false,true],
  [8,8,1.6,false,false,true], [8,8,10,true,false,true], [8,8,10,false,true,true],
] as const)('chooses the phone illustration for %i cores, %i GB, %f Mbps, saver %s, reduced motion %s',
  (hardwareConcurrency,deviceMemory,downlink,saveData,reduced,expected) => {
    vi.stubGlobal('navigator',{onLine:true,hardwareConcurrency,deviceMemory,connection:{downlink,saveData}});
    vi.stubGlobal('matchMedia',(query:string) => ({matches:query.includes('width') || reduced}));
    expect(wantsStill()).toBe(expected);
  });

it('uses actual script transfer time when a network is reported as fast', () => {
  const script = { initiatorType:'script', encodedBodySize:150000, responseStart:100, responseEnd:850 } as PerformanceResourceTiming;
  expect(slowTransfer([script])).toBe(true);
  expect(slowTransfer([{...script,responseEnd:220} as PerformanceResourceTiming])).toBe(false);
});
