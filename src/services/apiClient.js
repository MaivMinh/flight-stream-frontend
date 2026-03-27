import axios from "axios";

/// Cấu hình chung.
const API_BASE_URL = "http://localhost:8080/";

/// Tạo instance tập trung.
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: false,
  timeout: 20000, // 20 seconds
});

export default apiClient;
