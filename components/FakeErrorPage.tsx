import React from 'react';
import { AlertTriangle } from 'lucide-react';

interface FakeErrorPageProps {
  onSecretTrigger: () => void;
}

const FakeErrorPage: React.FC<FakeErrorPageProps> = ({ onSecretTrigger }) => {
  return (
    <div className="min-h-screen bg-white text-black font-mono p-8 flex flex-col items-center justify-center text-center">
      <div className="max-w-2xl w-full text-left space-y-4">
        <h1 className="text-4xl font-bold mb-8">500 Internal Server Error</h1>
        <hr className="border-black mb-8" />
        
        <p className="text-sm">nginx/1.18.0 (Ubuntu)</p>
        
        <div className="bg-gray-100 p-4 rounded border border-gray-300 text-xs break-all mt-8">
          <p className="text-red-700 font-bold mb-2">Error Traceback:</p>
          <p>File "/var/www/html/thumbgen/server.py", line 402, in connection_handler</p>
          <p className="ml-4">raise ConnectionRefusedError("Database connection timed out")</p>
          <p>ConnectionRefusedError: Fatal exception occurred at memory address 0x000000.</p>
        </div>

        <p className="mt-8 text-sm">
          The server encountered an internal error and was unable to complete your request. 
          Please contact the server administrator at admin@thumbgen.ai to inform them of the time this error occurred.
        </p>

        {/* Hidden Trigger Area */}
        <div className="mt-20 flex justify-center">
            <button 
                onClick={onSecretTrigger}
                className="text-red-600 font-mono font-bold text-sm opacity-30 hover:opacity-100 transition-all cursor-pointer"
                title="System Diagnostic"
            >
                ERROR
            </button>
        </div>
      </div>
    </div>
  );
};

export default FakeErrorPage;