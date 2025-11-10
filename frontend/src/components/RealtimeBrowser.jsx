import { useEffect, useRef, useState, useCallback } from 'react';

export default function RealtimeBrowser({ pageUrl }) {
  const iframeRef = useRef(null);
  const containerRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [scale, setScale] = useState(1);
  const [containerHeight, setContainerHeight] = useState(1080);

  const calculateScale = useCallback(() => {
    if (containerRef.current) {
      const containerWidth = containerRef.current.clientWidth;
      // 页面实际宽度是 1920px（在 executor.js 中设置的 viewport）
      const pageWidth = 1920;
      
      // 计算缩放比例，使页面宽度适应容器宽度
      const calculatedScale = containerWidth / pageWidth;
      setScale(calculatedScale);
      
      // 计算缩放后的高度
      const pageHeight = 1080;
      setContainerHeight(pageHeight * calculatedScale);
    }
  }, []);

  useEffect(() => {
    if (pageUrl && iframeRef.current) {
      setLoading(true);
      setError(null);
      
      // 加载页面
      iframeRef.current.src = pageUrl;
      
      const handleLoad = () => {
        setLoading(false);
        // 页面加载后计算缩放比例
        setTimeout(() => calculateScale(), 100);
        
        // iframe 加载完成
        console.log('iframe 加载完成');
      };
      
      const handleError = () => {
        setLoading(false);
        setError('加载失败，请刷新页面重试');
      };
      
      iframeRef.current.addEventListener('load', handleLoad);
      iframeRef.current.addEventListener('error', handleError);
      
      return () => {
        if (iframeRef.current) {
          iframeRef.current.removeEventListener('load', handleLoad);
          iframeRef.current.removeEventListener('error', handleError);
        }
      };
    }
  }, [pageUrl, calculateScale]);

  // 监听窗口大小变化，重新计算缩放比例
  useEffect(() => {
    window.addEventListener('resize', calculateScale);
    // 初始计算
    calculateScale();
    
    return () => {
      window.removeEventListener('resize', calculateScale);
    };
  }, [calculateScale]);

  // 监听来自 iframe 的消息
  useEffect(() => {
    const handleMessage = async (event) => {
      if (event.data && event.data.type === 'navigate') {
        console.log('📍 收到导航请求:', event.data.url);
        
        // 调用后端执行导航
        try {
          const response = await fetch('http://localhost:4000/navigate', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ url: event.data.url }),
          });
          
          const data = await response.json();
          if (data.success && data.devToolsUrl) {
            console.log('✅ 导航成功，更新页面 URL');
            // 更新 iframe URL
            if (iframeRef.current) {
              iframeRef.current.src = data.devToolsUrl;
            }
          }
        } catch (error) {
          console.error('导航失败:', error);
        }
      }
    };
    
    window.addEventListener('message', handleMessage);
    
    return () => {
      window.removeEventListener('message', handleMessage);
    };
  }, []);

  if (!pageUrl) {
    return (
      <div className="flex items-center justify-center h-full text-gray-400">
        <p>等待页面加载...</p>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative w-full overflow-hidden" style={{ height: `${containerHeight}px` }}>
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-100 z-10">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-2"></div>
            <p className="text-gray-500">正在加载实时页面...</p>
          </div>
        </div>
      )}
      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-100 z-10">
          <p className="text-red-500">{error}</p>
        </div>
      )}
      <div 
        style={{ 
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
          width: '1920px',
          height: '1080px'
        }}
      >
        <iframe
          ref={iframeRef}
          className="w-full h-full border-0"
          title="实时浏览器预览"
        />
      </div>
    </div>
  );
}

