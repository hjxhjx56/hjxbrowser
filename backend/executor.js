import puppeteer from 'puppeteer-core';
import dotenv from 'dotenv';

dotenv.config();

const BROWSERLESS_WS = process.env.BROWSERLESS_WS || 'ws://localhost:3000';

let browser = null;
let page = null;

export async function executeActions(actions) {
  const logs = [];
  const screenshots = [];

  try {
    // 连接到 Browserless（如果还没连接）
    if (!browser || !browser.isConnected()) {
      console.log(`连接到 Browserless: ${BROWSERLESS_WS}`);
      browser = await puppeteer.connect({
        browserWSEndpoint: BROWSERLESS_WS,
      });
      logs.push(`✅ 已连接到浏览器`);
    }

    // 创建或获取页面（如果还没创建或页面已关闭）
    if (!page || (page && page.isClosed())) {
      page = await browser.newPage();
      await page.setViewport({ width: 1920, height: 1080 });
      
      // 注入拦截脚本，阻止新窗口打开
      await page.evaluateOnNewDocument(() => {
        console.log('🔒 拦截脚本开始执行');
        
        // 重写 window.open
        window.open = function(url, target, features) {
          console.log('🚫 拦截 window.open:', url);
          if (url) {
            console.log('➡️ 发送到父窗口:', url);
            window.parent.postMessage({ type: 'navigate', url: url }, '*');
          }
          return null;
        };
        
        // 监听所有链接点击
        document.addEventListener('click', function(e) {
          const link = e.target.closest('a');
          if (link && link.href) {
            if (link.target === '_blank' || link.target === '_new') {
              e.preventDefault();
              e.stopPropagation();
              console.log('🔧 阻止新窗口并发送到父窗口:', link.href);
              window.parent.postMessage({ type: 'navigate', url: link.href }, '*');
            }
          }
        }, true);
        
        // 修改所有链接的 target 属性
        function modifyLinks() {
          const links = document.querySelectorAll('a');
          links.forEach(link => {
            if (link.target === '_blank' || link.target === '_new') {
              console.log('🔧 修改链接 target:', link.href);
              link.target = '_self';
            }
          });
        }
        
        // 监听 DOM 变化
        const observer = new MutationObserver(modifyLinks);
        observer.observe(document.body, {
          childList: true,
          subtree: true
        });
        
        // 延迟执行
        setTimeout(modifyLinks, 100);
        setTimeout(modifyLinks, 500);
        setTimeout(modifyLinks, 1000);
      });
      
      // 页面加载后也执行一次拦截
      page.on('domcontentloaded', async () => {
        try {
          await page.evaluate(() => {
            console.log('🔒 页面加载完成，执行拦截脚本');
            
            // 确保 window.open 被重写
            window.open = function(url, target, features) {
              console.log('🚫 拦截 window.open:', url);
              if (url) {
                console.log('➡️ 发送到父窗口:', url);
                window.parent.postMessage({ type: 'navigate', url: url }, '*');
              }
              return null;
            };
            
            // 监听所有链接点击
            document.addEventListener('click', function(e) {
              const link = e.target.closest('a');
              if (link && link.href) {
                if (link.target === '_blank' || link.target === '_new') {
                  e.preventDefault();
                  e.stopPropagation();
                  console.log('🔧 阻止新窗口并发送到父窗口:', link.href);
                  window.parent.postMessage({ type: 'navigate', url: link.href }, '*');
                }
              }
            }, true);
            
            // 修改所有链接
            const links = document.querySelectorAll('a');
            links.forEach(link => {
              if (link.target === '_blank' || link.target === '_new') {
                console.log('🔧 修改链接 target:', link.href);
                link.target = '_self';
              }
            });
          });
        } catch (error) {
          console.error('执行拦截脚本失败:', error);
        }
      });
      
      logs.push(`✅ 已创建新页面并注入拦截脚本`);
    }

    // 执行每个动作
    for (let i = 0; i < actions.length; i++) {
      const action = actions[i];
      console.log(`执行动作 ${i + 1}/${actions.length}:`, action.type);

      try {
        await executeAction(page, action, logs, screenshots);
      } catch (error) {
        logs.push(`❌ 动作 ${i + 1} 执行失败: ${error.message}`);
        console.error(`动作执行错误:`, error);
      }
    }

    // 最后截取一张图
    if (page && !page.isClosed()) {
      const finalScreenshot = await page.screenshot({ encoding: 'base64' });
      screenshots.push(finalScreenshot);
    }

    logs.push('✅ 所有动作执行完成');

    return { logs, screenshots };

  } catch (error) {
    logs.push(`❌ 执行失败: ${error.message}`);
    return { logs, screenshots, error: error.message };
  }
}

// 清理浏览器资源（用于重启）
export async function cleanupBrowser() {
  try {
    if (page && !page.isClosed()) {
      await page.close();
      console.log('✅ 页面已关闭');
    }
    if (browser && browser.isConnected()) {
      await browser.disconnect();
      console.log('✅ 浏览器连接已断开');
    }
    browser = null;
    page = null;
  } catch (error) {
    console.error('清理浏览器资源时出错:', error);
  }
}

async function executeAction(page, action, logs, screenshots) {
  switch (action.type) {
    case 'navigate':
      // 检查页面是否还在
      if (page.isClosed()) {
        throw new Error('页面已关闭，无法导航');
      }
      await page.goto(action.url, { waitUntil: 'domcontentloaded', timeout: 30000 });
      logs.push(`🌐 导航到: ${action.url}`);
      
      // 输出实际导航到的URL（可能会有重定向）
      if (!page.isClosed()) {
        const actualUrl = page.url();
        if (actualUrl !== action.url) {
          logs.push(`🌐 实际导航到: ${actualUrl}`);
        }
      }
      break;

    case 'click':
      if (page.isClosed()) {
        throw new Error('页面已关闭，无法点击');
      }
      await page.waitForSelector(action.selector, { timeout: 10000 });
      
      // 检查是否要点击第一个匹配的元素
      const targetIndex = action.index !== undefined ? action.index : -1;
      
      if (targetIndex >= 0) {
        // 点击指定索引的元素
        // 先获取匹配的元素数量用于调试
        const elementCount = await page.evaluate((selector) => {
          return document.querySelectorAll(selector).length;
        }, action.selector);
        
        logs.push(`📊 找到 ${elementCount} 个匹配元素`);
        
        if (elementCount === 0) {
          throw new Error(`未找到匹配的元素: ${action.selector}`);
        }
        
        if (targetIndex >= elementCount) {
          throw new Error(`索引 ${targetIndex} 超出范围，只找到 ${elementCount} 个元素`);
        }
        
        // 先滚动到目标元素并获取链接信息
        const linkInfo = await page.evaluate((selector, index) => {
          const elements = document.querySelectorAll(selector);
          if (elements[index]) {
            const element = elements[index];
            element.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return {
              tagName: element.tagName,
              href: element.href || element.getAttribute('href'),
              text: element.textContent.trim().substring(0, 50)
            };
          }
          return null;
        }, action.selector, targetIndex);
        
        if (linkInfo) {
          logs.push(`📍 目标元素: ${linkInfo.tagName}, 链接: ${linkInfo.href || '无'}, 文本: ${linkInfo.text}`);
        }
        
        // 添加：列出所有匹配的元素信息（用于调试）
        const allLinksInfo = await page.evaluate((selector) => {
          const elements = document.querySelectorAll(selector);
          return Array.from(elements).map((el, idx) => ({
            index: idx,
            tagName: el.tagName,
            href: el.href || el.getAttribute('href'),
            text: el.textContent.trim().substring(0, 50)
          }));
        }, action.selector);
        
        logs.push(`📋 所有匹配的元素 (共${allLinksInfo.length}个):`);
        allLinksInfo.forEach((info, idx) => {
          const marker = idx === targetIndex ? '👉 ' : '   ';
          logs.push(`${marker}[${idx}] ${info.text.substring(0, 40)}...`);
        });
        
        await page.waitForTimeout(300);
        
        // 监听导航事件
        const navigationPromise = page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 10000 }).catch(() => {
          // 如果没有导航发生，忽略错误
          return null;
        });
        
        // 获取元素在页面上的坐标并使用更可靠的方式点击
        const clickResult = await page.evaluate((selector, index) => {
          const elements = document.querySelectorAll(selector);
          if (elements[index]) {
            const element = elements[index];
            const rect = element.getBoundingClientRect();
            const centerX = rect.left + rect.width / 2;
            const centerY = rect.top + rect.height / 2;
            
            // 尝试点击链接
            if (element.tagName === 'A' && element.href) {
              // 直接跳转
              window.location.href = element.href;
              return { clicked: true, method: 'href', url: element.href };
            } else {
              // 尝试click
              element.click();
              return { clicked: true, method: 'click', x: centerX, y: centerY };
            }
          }
          return { clicked: false };
        }, action.selector, targetIndex);
        
        logs.push(`🖱️ 点击第 ${targetIndex + 1} 个: ${action.selector} (方法: ${clickResult.method || 'unknown'})`);
        
        // 等待导航完成（如果发生了的话）
        await navigationPromise;
        await page.waitForTimeout(500);
        
        // 输出导航后的实际URL
        if (!page.isClosed()) {
          const currentUrl = page.url();
          logs.push(`🌐 当前页面URL: ${currentUrl}`);
          
          // 重新注入拦截脚本
          try {
            await injectInterceptor();
            logs.push(`✅ 已重新注入拦截脚本`);
          } catch (err) {
            logs.push(`⚠️ 重新注入拦截脚本失败: ${err.message}`);
          }
          
          // 添加：截图显示跳转后的页面
          try {
            const screenshot = await page.screenshot({ encoding: 'base64' });
            screenshots.push(screenshot);
            logs.push(`📸 已截图当前页面`);
          } catch (err) {
            logs.push(`⚠️ 截图失败: ${err.message}`);
          }
        }
      } else {
        // 原来的逻辑：点击第一个匹配的元素
        // 滚动到元素位置
        await page.evaluate((selector) => {
          const element = document.querySelector(selector);
          if (element) {
            element.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }, action.selector);
        
        await page.waitForTimeout(200);
        
        // 监听导航事件
        const navigationPromise = page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 8000 }).catch(() => {
          // 如果没有导航发生，忽略错误
          return null;
        });
        
        // 尝试多种点击方式
        try {
          // 先尝试普通点击
          await page.click(action.selector);
          logs.push(`🖱️ 点击: ${action.selector}`);
        } catch (error) {
          // 如果失败，尝试强制点击
          try {
            await page.click(action.selector, { force: true });
            logs.push(`🖱️ 强制点击: ${action.selector}`);
          } catch (forceError) {
            // 如果还失败，使用 JavaScript 点击
            await page.evaluate((selector) => {
              const element = document.querySelector(selector);
              if (element) {
                element.click();
              }
            }, action.selector);
            logs.push(`🖱️ JS点击: ${action.selector}`);
          }
        }
        
        // 等待导航完成（如果发生了的话）
        await navigationPromise;
        await page.waitForTimeout(500);
        
        // 输出导航后的实际URL
        if (!page.isClosed()) {
          const currentUrl = page.url();
          logs.push(`🌐 当前页面URL: ${currentUrl}`);
          
          // 重新注入拦截脚本
          try {
            await injectInterceptor();
            logs.push(`✅ 已重新注入拦截脚本`);
          } catch (err) {
            logs.push(`⚠️ 重新注入拦截脚本失败: ${err.message}`);
          }
          
          // 添加：截图显示跳转后的页面
          try {
            const screenshot = await page.screenshot({ encoding: 'base64' });
            screenshots.push(screenshot);
            logs.push(`📸 已截图当前页面`);
          } catch (err) {
            logs.push(`⚠️ 截图失败: ${err.message}`);
          }
        }
      }
      break;

    case 'type':
      if (page.isClosed()) {
        throw new Error('页面已关闭，无法输入');
      }
      await page.waitForSelector(action.selector, { timeout: 10000 });
      await page.type(action.selector, action.text, { delay: 100 });
      logs.push(`⌨️ 输入: ${action.text}`);
      break;

    case 'keypress':
      for (const key of action.keys) {
        await page.keyboard.press(key);
        logs.push(`⌨️ 按键: ${key}`);
      }
      await page.waitForTimeout(500);
      break;

    case 'wait':
      await page.waitForTimeout(action.seconds * 1000);
      logs.push(`⏳ 等待: ${action.seconds}秒`);
      break;

    case 'screenshot':
      const screenshot = await page.screenshot({ encoding: 'base64' });
      screenshots.push(screenshot);
      logs.push(`📸 截图已保存`);
      break;

    case 'scroll':
      await page.evaluate((x, y) => {
        window.scrollTo(x, y);
      }, action.x, action.y);
      logs.push(`📜 滚动到: (${action.x}, ${action.y})`);
      await page.waitForTimeout(500);
      break;

    default:
      throw new Error(`不支持的动作类型: ${action.type}`);
  }
}

// 注入拦截脚本到当前页面
export async function injectInterceptor() {
  try {
    if (!page || page.isClosed()) {
      throw new Error('页面未创建或已关闭');
    }
    
    await page.evaluate(() => {
      console.log('🔒 重新注入拦截脚本');
      
      // 重写 window.open
      window.open = function(url, target, features) {
        console.log('🚫 拦截 window.open:', url);
        if (url) {
          console.log('➡️ 发送到父窗口:', url);
          // 通过 postMessage 通知父窗口
          window.parent.postMessage({ type: 'navigate', url: url }, '*');
        }
        return null;
      };
      
      // 监听所有链接点击
      document.addEventListener('click', function(e) {
        const link = e.target.closest('a');
        if (link && link.href) {
          if (link.target === '_blank' || link.target === '_new') {
            e.preventDefault();
            e.stopPropagation();
            console.log('🔧 阻止新窗口并发送到父窗口:', link.href);
            window.parent.postMessage({ type: 'navigate', url: link.href }, '*');
          }
        }
      }, true);
      
      // 修改所有链接的 target 属性
      function modifyLinks() {
        const links = document.querySelectorAll('a');
        links.forEach(link => {
          if (link.target === '_blank' || link.target === '_new') {
            console.log('🔧 修改链接 target:', link.href);
            link.target = '_self';
          }
        });
      }
      
      // 立即执行
      modifyLinks();
      
      // 监听 DOM 变化
      const observer = new MutationObserver(modifyLinks);
      observer.observe(document.body, {
        childList: true,
        subtree: true
      });
      
      // 延迟执行
      setTimeout(modifyLinks, 100);
      setTimeout(modifyLinks, 500);
      setTimeout(modifyLinks, 1000);
    });
    
    console.log('✅ 拦截脚本已注入');
  } catch (error) {
    console.error('注入拦截脚本失败:', error);
    throw error;
  }
}

// 获取页面的 DevTools URL（用于实时交互）
export async function getPageDevToolsUrl() {
  try {
    if (!page || page.isClosed()) {
      return null;
    }
    
    // 确保拦截脚本已注入
    await injectInterceptor();
    
    // 返回当前页面的实际 URL
    const pageUrl = await page.url();
    console.log('✅ 获取页面 URL:', pageUrl);
    
    // 返回代理URL，这样前端和后端访问的是同一个页面实例
    const proxyUrl = `http://localhost:4001/proxy?url=${encodeURIComponent(pageUrl)}`;
    console.log('✅ 返回代理URL:', proxyUrl);
    return proxyUrl;
  } catch (error) {
    console.error('获取 DevTools URL 失败:', error);
    return null;
  }
}

