import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

export function getAwsBinary() {
  const localAppData = process.env.LOCALAPPDATA || '';
  const candidates = [
    join(localAppData, 'Programs', 'Amazon', 'AWSCLIV2', 'aws.exe'),
    'C:\\Program Files\\Amazon\\AWSCLIV2\\aws.exe',
  ];
  for (const c of candidates) {
    if (c && existsSync(c)) {
      return `"${c}"`;
    }
  }
  return 'aws';
}

/**
 * 自动获取本地 aws login / default profile 凭证（免静态密钥）。
 * 优先调用 `aws configure export-credentials --format json` 兼容最新版 aws login 会话，
 * 若未导出则回退至 AWS SDK 默认凭证链（undefined）。
 */
export function resolveAwsCredentials() {
  const awsBin = getAwsBinary();
  try {
    const out = execSync(`${awsBin} configure export-credentials --format process`, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    const parsed = JSON.parse(out);
    if (parsed.AccessKeyId && parsed.SecretAccessKey) {
      return {
        accessKeyId: parsed.AccessKeyId,
        secretAccessKey: parsed.SecretAccessKey,
        sessionToken: parsed.SessionToken,
      };
    }
  } catch {
    // 回退到 AWS SDK 默认凭证链
  }
  return undefined;
}

export function resolveAwsRegion() {
  if (process.env.AWS_REGION) return process.env.AWS_REGION;
  if (process.env.REMOTION_AWS_REGION) return process.env.REMOTION_AWS_REGION;
  const awsBin = getAwsBinary();
  try {
    const out = execSync(`${awsBin} configure get region`, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (out) return out;
  } catch {
    // 忽略
  }
  return 'ap-southeast-2';
}
