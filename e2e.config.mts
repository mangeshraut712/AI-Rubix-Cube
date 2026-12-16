import type { E2EConfig } from 'e2e';
import { web } from '@e2e-dev/web';
export default { tests:'tests/tester-army/**/*.e2e.ts',cache:'off',cleanupTimeout:60000,workers:1,retries:0,timeout:120000, targets:[{name:'chromium',engine:web(),app:{url:'http://127.0.0.1:0',command:{executable:'node',args:['scripts/server.mjs','{port}'],log:'.e2e/logs/server.log'}}}] } satisfies E2EConfig;
