# Remotion 云端免费渲染项目（GitHub Actions）

## 项目说明
本项目基于 Remotion 4 + TypeScript 构建，内置 `Noto Sans SC` 中文字体支持，采用 **GitHub Actions (`ubuntu-latest`)** 免费云端机器完成视频渲染，彻底免去本地算力消耗与云厂商账单风险。

## 目录结构
- `.github/workflows/render.yml`：GitHub Actions 云端渲染工作流（自动安装中文字体、安装依赖、渲染 MP4 并上传至 Artifacts）
- `src/index.ts`、`src/Root.tsx`、`src/MainVideo.tsx`：Remotion 视频入口与主合成（默认 `MainVideo`，支持中文渲染）
- `.gitignore`：已排除 `node_modules/`、`out/`、`.env`、缓存与日志
- `package.json`：项目依赖与脚本配置

## 使用方法（GitHub Actions 云端免费出片）
1. 在 GitHub 上新建一个仓库（公开仓库免费额度无限制，私有仓库每月有 2000 分钟免费额度）。
2. 在本项目目录中关联远程仓库并推送：
   ```bash
   git remote add origin https://github.com/<你的用户名>/<你的仓库名>.git
   git push -u origin main
   ```
3. 打开 GitHub 仓库网页 → 点击顶部 **Actions** 标签 → 左侧选择 **Render Remotion Video (Cloud Free)** → 点击右侧 **Run workflow** 按钮即可触发云端渲染。
4. 等待约 1~2 分钟运行结束后，在页面底部 **Artifacts** 区域点击 `rendered-video-MainVideo-1` 即可直接下载成品 MP4。

## 当前进度
- [x] 清理 AWS 账号残留的 `remotion-lambda-role` 角色，确认 AWS 零资源占用、$0 费用
- [x] 创建 `.github/workflows/render.yml` 云端免费渲染工作流
- [x] 配置 `.gitignore` 并初始化本地 Git 仓库与初始提交
