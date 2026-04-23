/**
 * 开发工具：生成邀请码和激活码
 * 用法：node scripts/dev-generate-codes.mjs [--invite N] [--activation N]
 * 默认各生成 1 个
 */
import dotenv from "dotenv";
dotenv.config();

import { initDatabase } from "../src/db/database.js";
import { activationCodeRepository } from "../src/repositories/activationCodeRepository.js";
import { inviteCodeRepository } from "../src/repositories/inviteCodeRepository.js";
import { randomId, nowIso } from "../src/db/sql.js";
import { query } from "../src/db/client.js";
import crypto from "node:crypto";

const generateInviteCode = () => {
  const random = crypto.randomBytes(6).toString("base64url").toUpperCase();
  return `INV-${random}`;
};

const generateActivationCode = () => {
  const random = crypto.randomBytes(8).toString("base64url").toUpperCase();
  return `ACT-${random}`;
};

const parseArgs = () => {
  const args = process.argv.slice(2);
  const inviteCount = (() => {
    const idx = args.indexOf("--invite");
    return idx !== -1 && args[idx + 1] ? Number(args[idx + 1]) : 1;
  })();
  const activationCount = (() => {
    const idx = args.indexOf("--activation");
    return idx !== -1 && args[idx + 1] ? Number(args[idx + 1]) : 1;
  })();
  return { inviteCount, activationCount };
};

const main = async () => {
  await initDatabase();

  const users = query("SELECT id FROM users WHERE is_admin = 1 LIMIT 1");
  if (!users.length) {
    console.error("没有管理员账号，请先运行 init-admin");
    process.exit(1);
  }
  const adminId = users[0].id;

  const { inviteCount, activationCount } = parseArgs();

  if (inviteCount > 0) {
    console.log("\n=== 邀请码 ===");
    for (let i = 0; i < inviteCount; i++) {
      let code = generateInviteCode();
      while (inviteCodeRepository.existsByCode(code)) {
        code = generateInviteCode();
      }
      const id = randomId("invite");
      const createdAt = nowIso();
      inviteCodeRepository.create({
        id, code, createdBy: adminId,
        expiresAt: null, isTemporary: false,
        featureScope: "full", bindAccountLimit: 1, createdAt,
      });
      console.log(`  ${code}`);
    }
    console.log(`共生成 ${inviteCount} 个邀请码`);
  }

  if (activationCount > 0) {
    console.log("\n=== 激活码 ===");
    for (let i = 0; i < activationCount; i++) {
      let code = generateActivationCode();
      while (activationCodeRepository.existsByCode(code)) {
        code = generateActivationCode();
      }
      const id = randomId("actcode");
      const createdAt = nowIso();
      activationCodeRepository.create({
        id, code, createdBy: adminId,
        featureScope: "full", durationMonths: 12,
        saleAmountCents: 0, saleCurrency: "CNY", createdAt,
      });
      console.log(`  ${code}`);
    }
    console.log(`共生成 ${activationCount} 个激活码（有效期12个月）`);
  }

  console.log("\n完成！");
  process.exit(0);
};

main().catch((err) => {
  console.error("生成失败:", err.message || err);
  process.exit(1);
});
