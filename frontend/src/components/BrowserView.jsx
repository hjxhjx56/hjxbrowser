import { useState, useEffect } from 'react';
import RealtimeBrowser from './RealtimeBrowser';

export default function BrowserView({ screenshots, devToolsUrl }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [viewMode, setViewMode] = useState('realtime'); // 'realtime' | 'screenshot'

  useEffect(() => {
    if (screenshots.length > 0) {
      setCurrentIndex(screenshots.length - 1);
    }
  }, [screenshots.length]);

  if (screenshots.length === 0 && !devToolsUrl) {
    return (
      <div className="bg-white rounded-lg shadow p-4">
        <h2 className="text-lg font-semibold mb-3">🌐 浏览器预览</h2>
        <div className="border border-gray-300 rounded-lg overflow-hidden bg-gray-50">
          <div className="flex items-center justify-center h-96 text-gray-400">
            <p>等待执行指令...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow p-4">
      <div className="flex justify-between items-center mb-3">
        <h2 className="text-lg font-semibold">🌐 浏览器预览</h2>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setViewMode(viewMode === 'realtime' ? 'screenshot' : 'realtime')}
            className="px-3 py-1 bg-gray-200 rounded hover:bg-gray-300 text-sm transition-colors"
          >
            {viewMode === 'realtime' ? '📸 截图模式' : '🔴 实时模式'}
          </button>
          {viewMode === 'screenshot' && screenshots.length > 1 && (
            <>
              <button
                onClick={() => setCurrentIndex(Math.max(0, currentIndex - 1))}
                disabled={currentIndex === 0}
                className="px-3 py-1 bg-gray-200 rounded hover:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                ← 上一张
              </button>
              <span className="text-sm text-gray-600">
                {currentIndex + 1} / {screenshots.length}
              </span>
              <button
                onClick={() => setCurrentIndex(Math.min(screenshots.length - 1, currentIndex + 1))}
                disabled={currentIndex === screenshots.length - 1}
                className="px-3 py-1 bg-gray-200 rounded hover:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                下一张 →
              </button>
            </>
          )}
        </div>
      </div>
      <div className="border border-gray-300 rounded-lg overflow-hidden bg-gray-50">
        {viewMode === 'realtime' && devToolsUrl ? (
          <RealtimeBrowser pageUrl={devToolsUrl} />
        ) : screenshots.length > 0 ? (
          <img
            src={`data:image/png;base64,${screenshots[currentIndex]}`}
            alt={`浏览器截图 ${currentIndex + 1}`}
            className="w-full h-auto"
          />
        ) : (
          <div className="flex items-center justify-center h-96 text-gray-400">
            <p>暂无截图</p>
          </div>
        )}
      </div>
    </div>
  );
}

