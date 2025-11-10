import { useState } from 'react';
import ChatInput from './components/ChatInput';
import BrowserView from './components/BrowserView';
import ActionLog from './components/ActionLog';

function App() {
  const [logs, setLogs] = useState([]);
  const [screenshots, setScreenshots] = useState([]);
  const [devToolsUrl, setDevToolsUrl] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleCommand = async (prompt) => {
    setLoading(true);

    try {
      const response = await fetch('http://localhost:4000/command', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ prompt }),
      });

      const data = await response.json();

      if (data.success) {
        // 累积日志和截图，而不是替换
        setLogs(prevLogs => [...prevLogs, ...(data.logs || [])]);
        setScreenshots(prevScreenshots => [...prevScreenshots, ...(data.screenshots || [])]);
        
        // 更新 DevTools URL
        if (data.devToolsUrl) {
          setDevToolsUrl(data.devToolsUrl);
          
          // 注入拦截脚本，确保链接在当前窗口打开
          try {
            await fetch('http://localhost:4000/inject-interceptor', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
            });
            console.log('✅ 拦截脚本已注入');
          } catch (error) {
            console.error('注入拦截脚本失败:', error);
          }
        }
      } else {
        setLogs(prevLogs => [...prevLogs, `❌ 错误: ${data.error}`]);
      }
    } catch (error) {
      setLogs(prevLogs => [...prevLogs, `❌ 请求失败: ${error.message}`]);
    } finally {
      setLoading(false);
    }
  };

  const handleRestart = async () => {
    try {
      const response = await fetch('http://localhost:4000/restart', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const data = await response.json();

      if (data.success) {
        // 清空前端状态
        setLogs([]);
        setScreenshots([]);
        setDevToolsUrl(null);
        alert('已重新开始！可以开始新的对话流程。');
      }
    } catch (error) {
      alert(`清空失败: ${error.message}`);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100">
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold text-gray-900">
            🤖 hjxbrowser - AI 驱动浏览器
          </h1>
          <button
            onClick={handleRestart}
            className="bg-red-600 text-white py-2 px-4 rounded-md hover:bg-red-700 transition-colors"
          >
            🔄 重新开始
          </button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* 左侧输入区 */}
          <div className="lg:col-span-1">
            <ChatInput onSubmit={handleCommand} loading={loading} />
            <ActionLog logs={logs} />
          </div>

          {/* 右侧浏览器预览 */}
          <div className="lg:col-span-2">
            <BrowserView screenshots={screenshots} devToolsUrl={devToolsUrl} />
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;

