import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { generateActionPlan } from './agent.js';
import { executeActions, cleanupBrowser } from './executor.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

// 存储对话历史（内存存储）
let conversationHistory = [];

// 健康检查
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 执行命令接口
app.post('/command', async (req, res) => {
  try {
    const { prompt } = req.body;
    
    if (!prompt) {
      return res.status(400).json({ 
        success: false, 
        error: '缺少 prompt 参数' 
      });
    }

    console.log(`收到指令: ${prompt}`);
    console.log(`当前对话历史长度: ${conversationHistory.length}`);

    // 1. AI Agent 生成动作集合（传入对话历史）
    const actions = await generateActionPlan(prompt, conversationHistory);
    console.log('生成的动作集合:', JSON.stringify(actions, null, 2));

    // 2. 执行动作集合
    const result = await executeActions(actions);

    // 3. 获取 DevTools URL
    const { getPageDevToolsUrl } = await import('./executor.js');
    const devToolsUrl = await getPageDevToolsUrl();

    // 4. 更新对话历史
    conversationHistory.push(
      { role: 'user', content: prompt },
      { role: 'assistant', content: JSON.stringify(actions) }
    );

    res.json({
      success: true,
      actions,
      logs: result.logs,
      screenshots: result.screenshots,
      devToolsUrl: devToolsUrl,
      error: result.error
    });

  } catch (error) {
    console.error('执行错误:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// 重新开始接口
app.post('/restart', async (req, res) => {
  conversationHistory = [];
  console.log('对话历史已清空');
  
  // 清理浏览器资源
  await cleanupBrowser();
  
  res.json({ 
    success: true, 
    message: '对话历史已清空，浏览器已关闭，可以重新开始' 
  });
});

// 获取页面 DevTools URL（用于实时交互）
app.get('/page-devtools-url', async (req, res) => {
  try {
    const { getPageDevToolsUrl } = await import('./executor.js');
    const url = await getPageDevToolsUrl();
    if (url) {
      res.json({ success: true, url });
    } else {
      res.json({ success: false, error: '没有活动的页面' });
    }
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 重新注入拦截脚本接口
app.post('/inject-interceptor', async (req, res) => {
  try {
    const { injectInterceptor } = await import('./executor.js');
    await injectInterceptor();
    res.json({ success: true, message: '拦截脚本已重新注入' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 导航接口
app.post('/navigate', async (req, res) => {
  try {
    const { url } = req.body;
    if (!url) {
      return res.status(400).json({ success: false, error: '缺少 url 参数' });
    }
    
    const { executeActions } = await import('./executor.js');
    const { getPageDevToolsUrl } = await import('./executor.js');
    
    // 执行导航
    await executeActions([{ type: 'navigate', url }]);
    
    // 获取新页面 URL
    const devToolsUrl = await getPageDevToolsUrl();
    
    res.json({ success: true, devToolsUrl });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 后端服务启动在 http://localhost:${PORT}`);
  console.log(`📡 Browserless 地址: ${process.env.BROWSERLESS_WS}`);
});

