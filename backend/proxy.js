import express from 'express';
import puppeteer from 'puppeteer-core';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = process.env.PROXY_PORT || 4001;
const BROWSERLESS_WS = process.env.BROWSERLESS_WS || 'ws://localhost:3000';

let browser = null;

// 代理页面：注入拦截脚本并加载目标URL
app.get('/proxy', async (req, res) => {
  const targetUrl = req.query.url;
  
  if (!targetUrl) {
    return res.status(400).send('缺少 url 参数');
  }

  let page = null;
  
  try {
    // 连接到 Browserless
    if (!browser || !browser.isConnected()) {
      browser = await puppeteer.connect({
        browserWSEndpoint: BROWSERLESS_WS,
      });
    }

    // 每次都创建新页面，避免第二次导航错误
    page = await browser.newPage();
    await page.setViewport({ width: 1920, height: 1080 });
    
    // 注入拦截脚本（在新文档加载时执行）
    await page.evaluateOnNewDocument(() => {
      console.log('🔒 代理服务器拦截脚本开始执行');
      
      // 监听点击事件，拦截链接点击
      document.addEventListener('click', function(e) {
        const link = e.target.closest('a');
        if (link && link.href && !link.href.startsWith('http://localhost:4001/proxy')) {
          e.preventDefault();
          e.stopPropagation();
          
          console.log('🔧 拦截链接点击:', link.href);
          
          // 移除 target="_blank"
          if (link.target === '_blank' || link.target === '_new') {
            link.target = '_self';
          }
          
          // 用代理URL导航
          const proxyUrl = 'http://localhost:4001/proxy?url=' + encodeURIComponent(link.href);
          window.location.href = proxyUrl;
        }
      }, true);
      
      // 拦截 window.open
      window.open = function(url, target, features) {
        console.log('🚫 拦截 window.open:', url);
        if (url && !url.startsWith('http://localhost:4001/proxy')) {
          const proxyUrl = 'http://localhost:4001/proxy?url=' + encodeURIComponent(url);
          window.location.href = proxyUrl;
        }
        return null;
      };
    });

    // 导航到目标URL
    await page.goto(targetUrl, { waitUntil: 'networkidle2', timeout: 30000 });
    
    // 获取页面内容并注入拦截脚本
    const content = await page.content();
    
    // 在页面内容中注入拦截脚本
    const htmlWithScript = content.replace(
      '</head>',
      `<script>
        console.log('🔒 页面内拦截脚本执行');
        
        // 监听点击事件，拦截链接点击
        document.addEventListener('click', function(e) {
          const link = e.target.closest('a');
          if (link && link.href && !link.href.startsWith('http://localhost:4001/proxy')) {
            e.preventDefault();
            e.stopPropagation();
            
            console.log('🔧 拦截链接点击:', link.href);
            
            // 移除 target="_blank"
            if (link.target === '_blank' || link.target === '_new') {
              link.target = '_self';
            }
            
            // 用代理URL导航
            const proxyUrl = 'http://localhost:4001/proxy?url=' + encodeURIComponent(link.href);
            window.location.href = proxyUrl;
          }
        }, true);
        
        // 拦截 window.open
        window.open = function(url, target, features) {
          console.log('🚫 拦截 window.open:', url);
          if (url && !url.startsWith('http://localhost:4001/proxy')) {
            const proxyUrl = 'http://localhost:4001/proxy?url=' + encodeURIComponent(url);
            window.location.href = proxyUrl;
          }
          return null;
        };
      </script></head>`
    );
    
    res.send(htmlWithScript);
    
    // 关闭页面释放资源
    if (page && !page.isClosed()) {
      setTimeout(async () => {
        try {
          await page.close();
        } catch (e) {
          console.error('关闭页面失败:', e);
        }
      }, 1000);
    }
  } catch (error) {
    console.error('代理错误:', error);
    
    // 发生错误时也要关闭页面
    if (page && !page.isClosed()) {
      try {
        await page.close();
      } catch (e) {
        console.error('关闭页面失败:', e);
      }
    }
    
    res.status(500).send(`代理错误: ${error.message}`);
  }
});

app.listen(PORT, () => {
  console.log(`🔗 代理服务器启动在 http://localhost:${PORT}`);
});

