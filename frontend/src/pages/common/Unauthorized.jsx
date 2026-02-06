import { useNavigate } from 'react-router-dom';
import { Lock, LogIn, ArrowLeft } from 'lucide-react'; // Swapped for Lucide icons for consistency

const Unauthorized = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 px-4">
      <div className="max-w-md w-full text-center">
        {/* Visual Icon */}
        <div className="mb-6 flex justify-center">
          <div className="p-4 bg-red-100 rounded-full">
            <Lock className="h-12 w-12 text-red-600" />
          </div>
        </div>

        <h1 className="text-4xl font-extrabold text-gray-900 mb-2">403</h1>
        <h2 className="text-2xl font-bold text-gray-800 mb-4">Access Denied</h2>
        <p className="text-gray-600 mb-8">
          Oops! You don't have permission to access this page. Your session may have expired, or your account lacks the necessary roles.
        </p>

        <div className="flex flex-col space-y-3">
          <button
            onClick={() => navigate('/login', { replace: true })}
            className="w-full py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-bold flex items-center justify-center gap-2 shadow-sm"
          >
            <LogIn size={18} /> Re-login to Account
          </button>
          
          <button
            onClick={() => navigate(-1)}
            className="w-full py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-100 transition font-medium flex items-center justify-center gap-2"
          >
            <ArrowLeft size={16} /> Go Back
          </button>
        </div>
        
        <p className="mt-8 text-xs text-gray-400">
          Technical ID: ERR_AUTH_FORBIDDEN_403
        </p>
      </div>
    </div>
  );
};

export default Unauthorized;