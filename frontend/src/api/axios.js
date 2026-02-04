import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
});

// --- 1. REQUEST INTERCEPTOR ---
api.interceptors.request.use(
  (config) => {
    // 🔍 DOUBLE CHECK: Ensure your Login.jsx uses 'accessToken' as the key
    const token = localStorage.getItem('accessToken');
    
    if (token && token !== 'undefined' && token !== 'null') {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Helper for emergency save
const performForceSave = async () => {
  const draft = localStorage.getItem('exam_draft');
  const questionId = localStorage.getItem('current_question_id');
  
  if (draft && questionId) {
    try {
      // 🛰️ FIX: Updated URL to match your candidate.js /candidate/force-save route
      await axios.post(`${import.meta.env.VITE_API_URL}/candidate/force-save`, {
        draft,
        questionId
      }, { withCredentials: true });
      console.log("Emergency save successful.");
    } catch (e) {
      console.error("Emergency save failed.", e);
    }
  }
};

// --- 2. RESPONSE INTERCEPTOR ---
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // 1. If the error is 401 but coming from the LOGIN route, 
    // do NOT attempt refresh. Let the UI show "Invalid Credentials".
    if (error.response?.status === 401 && originalRequest.url.includes('/auth/login')) {
      return Promise.reject(error);
    }

    // 2. Handle 401 Unauthorized for protected routes (Attempt Token Refresh)
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        // Attempt to get a new token using the Refresh Cookie
        const { data } = await axios.post(
          `${import.meta.env.VITE_API_URL}/auth/refresh`, 
          {}, 
          { withCredentials: true }
        );

        const newAccessToken = data.accessToken;
        localStorage.setItem('accessToken', newAccessToken);

        // Update the failed request with the new token
        originalRequest.headers['Authorization'] = `Bearer ${newAccessToken}`;

        // Retry the original request (This will fix your /start GET call)
        return api(originalRequest);

      } catch (refreshError) {
        // --- 3. REFRESH FAILED: Session is totally dead ---
        console.warn("Refresh token expired. Logging out...");
        
        await performForceSave();
        
        localStorage.removeItem('accessToken');
        
        // Prevent infinite loops if user is already on login
        if (!window.location.pathname.includes('/login')) {
            window.location.href = '/login?reason=session_expired';
        }
        
        return Promise.reject(refreshError);
      }
    }
    return Promise.reject(error);
  }
);

export default api;