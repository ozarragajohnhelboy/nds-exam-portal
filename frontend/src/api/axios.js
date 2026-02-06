import axios from 'axios';

const api = axios.create({
  // Use relative path for Cloud Run Nginx proxy, fallback to env for local dev
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
});

// --- 1. REQUEST INTERCEPTOR ---
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('accessToken');
    
    // Clean check for valid token strings
    if (token && token !== 'undefined' && token !== 'null') {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Helper for emergency save during session expiration
const performForceSave = async () => {
  const draft = localStorage.getItem('exam_draft');
  const questionId = localStorage.getItem('current_question_id');
  
  if (draft && questionId) {
    try {
      // Use the 'api' instance base URL logic to ensure consistency
      await axios.post(`${api.defaults.baseURL}/candidate/force-save`, {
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

    // A. Prevent refresh logic if we are already on the login or refresh endpoints
    const isLoginRequest = originalRequest.url.includes('/auth/login');
    const isRefreshRequest = originalRequest.url.includes('/auth/refresh');

    if (error.response?.status === 401) {
      // If the login fails, or if the refresh itself fails, wipe everything
      if (isLoginRequest || isRefreshRequest) {
        if (isRefreshRequest) {
          localStorage.removeItem('accessToken');
          if (!window.location.pathname.includes('/login')) {
            window.location.href = '/login?reason=session_expired';
          }
        }
        return Promise.reject(error);
      }

      // B. Attempt Token Refresh for other protected routes
      if (!originalRequest._retry) {
        originalRequest._retry = true;

        try {
          // Use axios (not api instance) to avoid request interceptor header logic here
          const { data } = await axios.post(
            `${api.defaults.baseURL}/auth/refresh`, 
            {}, 
            { withCredentials: true }
          );

          const newAccessToken = data.accessToken;
          localStorage.setItem('accessToken', newAccessToken);

          // Update the failed request with the new token
          originalRequest.headers['Authorization'] = `Bearer ${newAccessToken}`;

          // Retry the original request
          return api(originalRequest);

        } catch (refreshError) {
          // C. REFRESH FAILED: Session is dead
          console.warn("Refresh token expired. Logging out...");
          
          await performForceSave();
          
          localStorage.removeItem('accessToken');
          
          if (!window.location.pathname.includes('/login')) {
            window.location.href = '/login?reason=session_expired';
          }
          
          return Promise.reject(refreshError);
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;