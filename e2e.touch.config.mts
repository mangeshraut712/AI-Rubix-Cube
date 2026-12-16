import base from './e2e.config.mts';
import type { E2EConfig } from 'e2e';
export default {
 ...base,
 tests:'tests/tester-army/touch-controls.e2e.ts',
 output:'.e2e-touch-20261004',
 targets:base.targets.map(target=>({...target,app:{...target.app,command:{...target.app.command,log:'.e2e-touch-20261004/logs/server.log'}}})),
} satisfies E2EConfig;
