import { execSync, spawnSync } from 'node:child_process';
import {
  resolveAwsCredentials,
  resolveAwsRegion,
} from './aws-credentials.mjs';

const args = process.argv.slice(2);
if (args.length === 0) {
  console.error('用法: node scripts/run-remotion-lambda.mjs <remotion lambda 子命令参数...>');
  process.exit(1);
}

const creds = resolveAwsCredentials();
const region = resolveAwsRegion();

const env = { ...process.env };
if (creds) {
  env.AWS_ACCESS_KEY_ID = creds.accessKeyId;
  env.AWS_SECRET_ACCESS_KEY = creds.secretAccessKey;
  env.REMOTION_AWS_ACCESS_KEY_ID = creds.accessKeyId;
  env.REMOTION_AWS_SECRET_ACCESS_KEY = creds.secretAccessKey;
  if (creds.sessionToken) {
    env.AWS_SESSION_TOKEN = creds.sessionToken;
    env.REMOTION_AWS_SESSION_TOKEN = creds.sessionToken;
  }
}
env.AWS_REGION = env.AWS_REGION || region;
env.REMOTION_AWS_REGION = env.REMOTION_AWS_REGION || region;

// 若命令未显式指定 --region 且非 policies 命令，自动附加区域参数
const hasRegionFlag = args.some((a) => a === '--region' || a.startsWith('--region='));
const isPoliciesCmd = args[0] === 'policies';
const finalArgs =
  !hasRegionFlag && !isPoliciesCmd
    ? ['remotion', 'lambda', ...args, `--region=${region}`]
    : ['remotion', 'lambda', ...args];

const result = spawnSync('npx.cmd', finalArgs, {
  stdio: 'inherit',
  env,
  shell: true,
});

process.exit(result.status ?? 1);
