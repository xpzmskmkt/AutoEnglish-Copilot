'use strict';

module.exports = `
#library,
#about {
  max-width: 100%;
  color: #1d1d1f;
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "SF Pro Text", "Helvetica Neue", sans-serif;
  font-size: 14px;
  line-height: 1.6;
  -webkit-font-smoothing: antialiased;
}

#library *,
#about * {
  box-sizing: border-box;
}

#library .lib-tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

#library .lib-tools input,
#library .lib-tools select,
#library .lib-tools button,
#library .lib-foot button {
  font: inherit;
  min-width: 0;
  height: 34px;
  padding: 0 10px;
  border: 1px solid #d2d2d7;
  border-radius: 8px;
  background: #ffffff;
  color: #1d1d1f;
  transition: border-color 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease;
}

#library .lib-tools input {
  flex: 1 1 180px;
}

#library .lib-tools input::placeholder {
  color: #86868b;
}

#library .lib-tools select {
  flex: 0 1 130px;
  max-width: 100%;
}

#library .lib-tools button,
#library .lib-foot button {
  cursor: pointer;
  color: #0066cc;
  background: #f5f5f7;
  border-color: #d2d2d7;
  white-space: nowrap;
}

#library .lib-tools button:hover:not(:disabled),
#library .lib-foot button:hover:not(:disabled) {
  background: #e8e8ed;
  border-color: #c7c7cc;
}

#library .lib-tools button:disabled,
#library .lib-foot button:disabled {
  color: #86868b;
  background: #f5f5f7;
  opacity: 0.6;
  cursor: not-allowed;
}

#library .lib-tools input:focus,
#library .lib-tools select:focus,
#library .lib-tools button:focus-visible,
#library .lib-foot button:focus-visible,
#library .lib-card summary:focus-visible,
#library .lib-links a:focus-visible,
#about .lib-card summary:focus-visible,
#about .lib-links a:focus-visible,
#about a:focus-visible {
  outline: none;
  border-color: #0071e3;
  box-shadow: 0 0 0 3px rgba(0, 113, 227, 0.22);
}

#library .lib-stats,
#about .lib-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
  margin-bottom: 12px;
  font-size: 13px;
  color: #6e6e73;
}

#library .lib-card,
#about .lib-card {
  max-width: 100%;
  background: #ffffff;
  border: 1px solid #e5e5ea;
  border-radius: 12px;
  padding: 12px 14px;
  margin-bottom: 10px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03);
  overflow-wrap: anywhere;
  word-break: break-word;
}

#library .lib-card details,
#about .lib-card details {
  margin: 0;
}

#library .lib-card summary,
#about .lib-card summary {
  cursor: pointer;
  font-weight: 500;
  color: #1d1d1f;
  border-radius: 6px;
  overflow-wrap: anywhere;
  word-break: break-word;
}

#library .lib-card .lib-answer,
#about .lib-card .lib-answer {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid #f0f0f5;
  color: #2c2c2e;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  word-break: break-word;
}

#library .lib-meta,
#about .lib-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 10px;
  margin-top: 6px;
  font-size: 12px;
  color: #6e6e73;
  overflow-wrap: anywhere;
  word-break: break-word;
}

#library .lib-links,
#about .lib-links {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
  margin-top: 8px;
}

#library .lib-links a,
#about .lib-links a,
#about a {
  color: #0066cc;
  text-decoration: none;
  border-radius: 4px;
  overflow-wrap: anywhere;
  word-break: break-word;
}

#library .lib-links a:hover,
#about .lib-links a:hover,
#about a:hover {
  text-decoration: underline;
  color: #004999;
}

#library .lib-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 14px;
  padding-top: 10px;
  border-top: 1px solid #e5e5ea;
  font-size: 13px;
  color: #6e6e73;
}

#about h1,
#about h2,
#about h3 {
  margin: 0 0 8px;
  font-weight: 600;
  color: #1d1d1f;
}

#about p {
  margin: 0 0 10px;
  color: #424245;
  overflow-wrap: anywhere;
  word-break: break-word;
}

@media (max-width: 420px) {
  #library .lib-tools {
    gap: 6px;
  }

  #library .lib-tools input,
  #library .lib-tools select,
  #library .lib-tools button {
    flex: 1 1 100%;
    width: 100%;
  }

  #library .lib-card,
  #about .lib-card {
    padding: 10px 12px;
    border-radius: 10px;
  }

  #library .lib-foot {
    justify-content: center;
  }
}
`;
