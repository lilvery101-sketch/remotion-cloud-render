import 'dotenv/config';
import { execSync } from 'node:child_process';
import { STSClient, GetCallerIdentityCommand } from '@aws-sdk/client-sts';
import {
  IAMClient,
  GetRoleCommand,
  CreateRoleCommand,
  PutRolePolicyCommand,
  PutUserPolicyCommand,
} from '@aws-sdk/client-iam';
import {
  resolveAwsCredentials,
  resolveAwsRegion,
} from './aws-credentials.mjs';

const region = resolveAwsRegion();
const credentials = resolveAwsCredentials();

const ROLE_NAME = 'remotion-lambda-role';
const ROLE_POLICY_NAME = 'remotion-lambda-role-policy';
const USER_POLICY_NAME = 'remotion-user-policy';

function getPolicyJson(type) {
  const cmd = `npx.cmd remotion lambda policies ${type}`;
  const output = execSync(cmd, { encoding: 'utf8' });
  const start = output.indexOf('{');
  const end = output.lastIndexOf('}');
  if (start === -1 || end === -1) {
    throw new Error(`无法从 "${cmd}" 解析 JSON 策略:\n${output}`);
  }
  return output.slice(start, end + 1);
}

async function main() {
  const rolePolicyDoc = getPolicyJson('role');
  const userPolicyDoc = getPolicyJson('user');

  const sts = new STSClient({ region, ...(credentials ? { credentials } : {}) });
  const iam = new IAMClient({
    region: 'us-east-1',
    ...(credentials ? { credentials } : {}),
  });

  const caller = await sts.send(new GetCallerIdentityCommand({}));
  console.log(`当前操作身份: ${caller.Arn}`);

  const trustPolicy = JSON.stringify({
    Version: '2012-10-17',
    Statement: [
      {
        Effect: 'Allow',
        Principal: { Service: 'lambda.amazonaws.com' },
        Action: 'sts:AssumeRole',
      },
    ],
  });

  let roleOk = false;
  let userOk = false;

  // 1. 创建或更新 remotion-lambda-role
  try {
    try {
      await iam.send(new GetRoleCommand({ RoleName: ROLE_NAME }));
      console.log(`ℹ️ 角色 ${ROLE_NAME} 已存在，将直接更新其内联策略...`);
    } catch (e) {
      if (e.name === 'NoSuchEntityException') {
        await iam.send(
          new CreateRoleCommand({
            RoleName: ROLE_NAME,
            AssumeRolePolicyDocument: trustPolicy,
            Description: 'Execution role for Remotion Lambda',
          })
        );
        console.log(`✅ 已创建 IAM 角色: ${ROLE_NAME}`);
      } else {
        throw e;
      }
    }

    await iam.send(
      new PutRolePolicyCommand({
        RoleName: ROLE_NAME,
        PolicyName: ROLE_POLICY_NAME,
        PolicyDocument: rolePolicyDoc,
      })
    );
    console.log(`✅ 已为 ${ROLE_NAME} 附加策略: ${ROLE_POLICY_NAME}`);
    roleOk = true;
  } catch (err) {
    console.error(`❌ 自动配置角色 ${ROLE_NAME} 失败: ${err.message}`);
  }

  // 2. 判断当前身份类型
  if (caller.Arn && (caller.Arn.includes(':root') || caller.Arn.includes(':assumed-role/'))) {
    console.log('ℹ️ 当前为 Root 根账号或浏览器免密登录会话（Assumed Role），无需额外附加静态 IAM User 策略。');
    userOk = true;
  } else if (caller.Arn && caller.Arn.includes(':user/')) {
    const userName = caller.Arn.split(':user/')[1].split('/').pop();
    try {
      await iam.send(
        new PutUserPolicyCommand({
          UserName: userName,
          PolicyName: USER_POLICY_NAME,
          PolicyDocument: userPolicyDoc,
        })
      );
      console.log(`✅ 已为用户 ${userName} 附加策略: ${USER_POLICY_NAME}`);
      userOk = true;
    } catch (err) {
      console.error(`❌ 自动为用户 ${userName} 附加策略失败: ${err.message}`);
    }
  } else {
    console.log('ℹ️ 当前身份非传统 IAM User，跳过附加用户内联策略。');
    userOk = true;
  }

  if (!roleOk || !userOk) {
    console.log('\n================ 需要手动配置的 IAM 策略 JSON ================\n');
    if (!roleOk) {
      console.log('--- [1] Role Policy (角色名: remotion-lambda-role) ---');
      console.log(rolePolicyDoc);
    }
    if (!userOk) {
      console.log('\n--- [2] User Policy (附加给当前 IAM 用户) ---');
      console.log(userPolicyDoc);
    }
    process.exit(2);
  }

  console.log('\n🎉 IAM 角色与权限策略已全部配置完成！');
}

main().catch((err) => {
  console.error('IAM 配置脚本运行失败:', err);
  process.exit(1);
});
