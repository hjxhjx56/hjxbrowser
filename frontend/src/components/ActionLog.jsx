export default function ActionLog({ logs }) {
  return (
    <div className="bg-white rounded-lg shadow p-4">
      <h2 className="text-lg font-semibold mb-3">📋 操作日志</h2>
      <div className="space-y-1 max-h-96 overflow-y-auto">
        {logs.length === 0 ? (
          <p className="text-gray-400 text-sm">暂无日志</p>
        ) : (
          logs.map((log, index) => (
            <div
              key={index}
              className="text-sm p-2 bg-gray-50 rounded"
            >
              {log}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

