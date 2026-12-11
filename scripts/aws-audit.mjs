import 'dotenv/config';
import { STSClient, GetCallerIdentityCommand } from '@aws-sdk/client-sts';
import {
  CostExplorerClient,
  GetCostAndUsageCommand,
} from '@aws-sdk/client-cost-explorer';
import {
  EC2Client,
  DescribeInstancesCommand,
  DescribeNatGatewaysCommand,
} from '@aws-sdk/client-ec2';
import { S3Client, ListBucketsCommand } from '@aws-sdk/client-s3';
import {
  resolveAwsCredentials,
  resolveAwsRegion,
} from './aws-credentials.mjs';

const region = resolveAwsRegion();
const credentials = resolveAwsCredentials();

async function main() {
  console.log(`\n================ AWS 账号额度与安全自检 (${region}) ================\n`);

  // 1. 身份校验 (STS)
  const sts = new STSClient({ region, ...(credentials ? { credentials } : {}) });
  try {
    const id = await sts.send(new GetCallerIdentityCommand({}));
    console.log('✅ [1/4] 身份校验成功:');
    console.log(`   - Account ID: ${id.Account}`);
    console.log(`   - ARN:        ${id.Arn}`);
    console.log(`   - UserId:     ${id.UserId}`);
  } catch (err) {
    console.error('❌ [1/4] 身份校验失败（请确认已完成 aws login 登录）:', err.message);
    process.exit(1);
  }

  // 2. 近期账单查询 (Cost Explorer，固定使用 us-east-1 端点)
  const ce = new CostExplorerClient({
    region: 'us-east-1',
    ...(credentials ? { credentials } : {}),
  });
  try {
    const now = new Date();
    const start = new Date(now);
    start.setDate(now.getDate() - 30);
    const fmt = (d) => d.toISOString().slice(0, 10);

    const costRes = await ce.send(
      new GetCostAndUsageCommand({
        TimePeriod: { Start: fmt(start), End: fmt(now) },
        Granularity: 'MONTHLY',
        Metrics: ['UnblendedCost'],
        GroupBy: [{ Type: 'DIMENSION', Key: 'SERVICE' }],
      })
    );
    console.log('\n✅ [2/4] 近 30 天账单消费情况 (Cost Explorer):');
    let total = 0;
    for (const period of costRes.ResultsByTime || []) {
      console.log(`   周期: ${period.TimePeriod.Start} ~ ${period.TimePeriod.End}`);
      const groups = (period.Groups || []).filter(
        (g) => parseFloat(g.Metrics?.UnblendedCost?.Amount || '0') > 0.0001
      );
      if (groups.length === 0) {
        console.log('   - 无明显计费项 ($0.00)');
      } else {
        for (const g of groups) {
          const amt = parseFloat(g.Metrics.UnblendedCost.Amount);
          total += amt;
          console.log(
            `   - ${g.Keys.join(', ')}: $${amt.toFixed(4)} ${g.Metrics.UnblendedCost.Unit}`
          );
        }
      }
    }
    console.log(`   合计消费: $${total.toFixed(4)} USD`);
  } catch (err) {
    console.log('\n⚠️ [2/4] Cost Explorer 账单查询未返回数据（新账号未开启 Cost Explorer 或权限不足属常见现象）:');
    console.log(`   原因: ${err.message}`);
  }

  // 3. 检查 EC2 与 NAT Gateway（排查隐形高额计费资源）
  const ec2 = new EC2Client({ region, ...(credentials ? { credentials } : {}) });
  try {
    const [instRes, natRes] = await Promise.all([
      ec2.send(new DescribeInstancesCommand({})),
      ec2.send(new DescribeNatGatewaysCommand({})),
    ]);
    const instances = [];
    for (const r of instRes.Reservations || []) {
      for (const inst of r.Instances || []) {
        instances.push({
          id: inst.InstanceId,
          type: inst.InstanceType,
          state: inst.State?.Name,
        });
      }
    }
    const activeNats = (natRes.NatGateways || []).filter(
      (n) => n.State !== 'deleted'
    );
    console.log(`\n✅ [3/4] ${region} 区域 EC2 与 NAT Gateway 检查:`);
    console.log(`   - EC2 实例数量: ${instances.length}`);
    for (const i of instances) {
      console.log(`     * ${i.id} (${i.type}) - ${i.state}`);
    }
    console.log(`   - 活跃 NAT Gateway 数量: ${activeNats.length}`);
    if (activeNats.length > 0) {
      console.log('   🚨 警告：检测到活跃 NAT Gateway，可能持续产生按小时计费！');
    } else {
      console.log('   - 无 NAT Gateway，符合防超额无 VPC 原则。');
    }
  } catch (err) {
    console.log('\n⚠️ [3/4] EC2 / NAT Gateway 检查跳过或权限不足:', err.message);
  }

  // 4. S3 存储桶检查
  const s3 = new S3Client({ region, ...(credentials ? { credentials } : {}) });
  try {
    const bucketsRes = await s3.send(new ListBucketsCommand({}));
    const buckets = bucketsRes.Buckets || [];
    console.log(`\n✅ [4/4] S3 存储桶数量: ${buckets.length}`);
    for (const b of buckets) {
      console.log(`   - ${b.Name} (创建于 ${b.CreationDate?.toISOString().slice(0, 10)})`);
    }
  } catch (err) {
    console.log('\n⚠️ [4/4] S3 存储桶列表检查失败:', err.message);
  }

  console.log('\n====================================================================\n');
}

main().catch((e) => {
  console.error('执行异常:', e);
  process.exit(1);
});
