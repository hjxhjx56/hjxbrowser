# hjxbrowser - AI 驱动浏览器交互平台

一个通过自然语言指令控制浏览器的 AI Agent 平台。

## 🎯 项目功能

- 用户通过自然语言指令控制浏览器（例如"打开 GitHub 搜索 Sealos"）
- AI Agent 将自然语言解析为动作集合（Action Plan）
- 后端执行动作集合，通过 Puppeteer 控制 Browserless 中的 Chrome 实例
- 前端显示用户交互界面与浏览器预览，提供操作日志

## 🛠️ 技术栈

- **前端**: React + Vite + Tailwind CSS
- **后端**: Node.js + Express
- **AI**: OpenAI GPT-4
- **浏览器执行**: Puppeteer-core + Browserless

## 📦 安装与启动

### 前置要求

- Node.js >= 18
- pnpm
- Docker

### 1. 启动 Browserless

```bash
docker run --rm -p 3000:3000 browserless/chrome:latest
```

### 2. 配置环境变量

进入 `backend` 目录，创建 `.env` 文件：

```env
BROWSERLESS_WS=ws://localhost:3000
PORT=4000
OPENAI_API_KEY=your_openai_key_here
OPENAI_MODEL=gpt-4-turbo-preview
```

### 3. 安装依赖并启动后端

```bash
cd backend
pnpm install
pnpm dev
```

后端将在 `http://localhost:4000` 启动

### 4. 安装依赖并启动前端

```bash
cd frontend
pnpm install
pnpm dev
```

前端将在 `http://localhost:5173` 启动

## 🚀 使用方式

1. 打开浏览器访问 `http://localhost:5173`
2. 在输入框中输入自然语言指令
3. 点击"执行指令"按钮
4. 查看右侧浏览器预览和左侧操作日志

## 📝 示例指令

- "打开 GitHub 搜索 Sealos"
- "访问知乎并搜索 AI"
- "打开百度搜索 Node.js"

## 🏗️ 项目结构

```
hjxbrowser/
├── backend/
│   ├── server.js          # Express 服务器
│   ├── agent.js           # AI Agent 核心逻辑
│   ├── executor.js        # Puppeteer 执行器
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── App.jsx        # 根组件
│   │   ├── components/    # 组件目录
│   │   └── main.jsx      # 入口文件
│   └── package.json
└── README.md
```

## 🔧 开发说明

- 项目采用 ES Modules 语法
- 后端使用 nodemon 实现热重载
- 前端使用 Vite 实现快速开发

## 📄 License

MIT

