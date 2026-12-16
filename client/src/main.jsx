import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css';
import './index.css';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { AppProvider } from './context/AppContext.jsx';
import { FeedbackProvider } from './components/Feedback.jsx';

try {
  const savedTheme = localStorage.getItem('sd-theme');
  if (savedTheme === 'dark' || savedTheme === 'light') {
    document.documentElement.setAttribute('data-bs-theme', savedTheme);
  }
} catch {
  // ignore
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <AuthProvider>
      <AppProvider>
        <FeedbackProvider>
          <App />
        </FeedbackProvider>
      </AppProvider>
    </AuthProvider>
  </BrowserRouter>
);
