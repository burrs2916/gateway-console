# GreptimeDB 检查功能实施文档

## 📋 概述

本文档详细说明了 GreptimeDB 检查功能的实施步骤，包括优先级、目录结构和具体文件操作。

---

## 🎯 实施优先级

### **优先级 1：核心功能（必须）**
1. 创建系统检测工具
2. 创建 GreptimeDB 子模块
3. 实现检查是否已启动
4. 实现获取 GreptimeDB 版本
5. 实现版本兼容性检查
6. 更新 ProvisioningService
7. 更新 Handler 层
8. 更新 ApiState

### **优先级 2：基础设施（可选）**
1. 实现 GreptimeDB Engine 层
2. 实现错误处理
3. 添加日志记录

### **优先级 3：增强功能（可选）**
1. 添加配置管理
2. 添加单元测试
3. 添加集成测试

---

## 📁 目录结构

```
edge-conductor/
├── common/src/utils/                   # 📝 已存在
│   ├── config.rs                      # 已存在
│   ├── mod.rs                         # 📝 更新文件
│   └── system_info.rs                 # 📝 新建文件
├── application/src/services/provisioning/
│   ├── service.rs                      # ProvisioningService（主服务）
│   ├── types.rs                        # Provisioning 类型定义
│   └── greptimedb/                     # 📝 新建目录
│       ├── service.rs                  # 📝 新建文件
│       ├── types.rs                    # 📝 新建文件
│       └── mod.rs                      # 📝 新建文件
├── infrastructure/src/
│   └── greptime/                       # 📝 已存在（文件为空）
│       ├── engine.rs                   # 📝 实现文件
│       ├── error.rs                    # 📝 实现文件
│       ├── schema.rs                   # 📝 实现文件
│       └── mod.rs                      # 📝 更新文件
├── api/src/
│   ├── handlers/http/system/
│   │   └── greptimedb.rs               # 📝 更新文件
│   └── dto/system/
│       └── response.rs                 # 📝 更新文件
└── common/src/models/
    └── config.rs                        # 📝 更新文件（添加 GreptimeDB 配置）
```

---

## 🚀 实施步骤

### **步骤 0：创建系统检测工具**

#### 0.1 创建 system_info.rs
**文件**: `common/src/utils/system_info.rs`

**内容**:
```rust
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

/// 操作系统信息
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SystemInfo {
    /// 操作系统类型
    pub os_type: String,
    
    /// 操作系统版本
    pub os_version: String,
    
    /// 架构
    pub arch: String,
    
    /// 其他系统信息
    pub additional_info: HashMap<String, String>,
}

impl SystemInfo {
    /// 获取当前系统信息
    pub fn current() -> Self {
        SystemInfoDetector::get_system_info()
    }
    
    /// 检查操作系统兼容性
    pub fn check_os_compatibility(&self, supported_os: &[String]) -> bool {
        SystemInfoDetector::check_os_compatibility(self, supported_os)
    }
    
    /// 检查架构兼容性
    pub fn check_arch_compatibility(&self, supported_arch: &[String]) -> bool {
        SystemInfoDetector::check_arch_compatibility(self, supported_arch)
    }
}

/// 系统检测工具
pub struct SystemInfoDetector;

impl SystemInfoDetector {
    /// 获取系统信息
    /// 
    /// 自动检测当前运行环境的操作系统、版本和架构信息。
    /// 
    /// # 支持的操作系统
    /// - Linux: 读取 `/etc/os-release` 文件
    /// - macOS: 执行 `sw_vers` 命令
    /// - Windows: 读取注册表（需要 `winreg` 依赖）
    /// 
    /// # 返回值
    /// 返回包含系统信息的 `SystemInfo` 结构体
    pub fn get_system_info() -> SystemInfo {
        SystemInfo {
            os_type: std::env::consts::OS.to_string(),
            os_version: Self::get_os_version(),
            arch: std::env::consts::ARCH.to_string(),
            additional_info: Self::get_additional_info(),
        }
    }
    
    /// 检查操作系统兼容性
    /// 
    /// # 参数
    /// - `system_info`: 系统信息
    /// - `supported_os`: 支持的操作系统列表
    /// 
    /// # 返回值
    /// - `true`: 操作系统兼容
    /// - `false`: 操作系统不兼容
    pub fn check_os_compatibility(
        system_info: &SystemInfo,
        supported_os: &[String]
    ) -> bool {
        supported_os.contains(&system_info.os_type)
    }
    
    /// 检查架构兼容性
    /// 
    /// # 参数
    /// - `system_info`: 系统信息
    /// - `supported_arch`: 支持的架构列表
    /// 
    /// # 返回值
    /// - `true`: 架构兼容
    /// - `false`: 架构不兼容
    pub fn check_arch_compatibility(
        system_info: &SystemInfo,
        supported_arch: &[String]
    ) -> bool {
        supported_arch.contains(&system_info.arch)
    }
    
    /// 获取操作系统版本
    fn get_os_version() -> String {
        #[cfg(target_os = "linux")]
        {
            Self::get_linux_version()
        }
        
        #[cfg(target_os = "macos")]
        {
            Self::get_macos_version()
        }
        
        #[cfg(target_os = "windows")]
        {
            Self::get_windows_version()
        }
        
        #[cfg(not(any(target_os = "linux", target_os = "macos", target_os = "windows")))]
        {
            "Unknown".to_string()
        }
    }
    
    /// 获取 Linux 版本
    #[cfg(target_os = "linux")]
    fn get_linux_version() -> String {
        use std::fs;
        
        if let Ok(content) = fs::read_to_string("/etc/os-release") {
            content
                .lines()
                .find(|line| line.starts_with("PRETTY_NAME="))
                .and_then(|line| line.strip_prefix("PRETTY_NAME="))
                .and_then(|name| name.strip('"'))
                .unwrap_or("Linux (Unknown)")
                .to_string()
        } else {
            "Linux (Unknown)".to_string()
        }
    }
    
    /// 获取 macOS 版本
    #[cfg(target_os = "macos")]
    fn get_macos_version() -> String {
        use std::process::Command;
        
        match Command::new("sw_vers")
            .arg("-productVersion")
            .output()
        {
            Ok(output) => {
                let version = String::from_utf8_lossy(&output.stdout).trim().to_string();
                if version.is_empty() {
                    "macOS (Unknown)".to_string()
                } else {
                    format!("macOS {}", version)
                }
            }
            Err(_) => "macOS (Unknown)".to_string(),
        }
    }
    
    /// 获取 Windows 版本
    #[cfg(target_os = "windows")]
    fn get_windows_version() -> String {
        use winreg::RegKey;
        
        match RegKey::predef(HKEY_LOCAL_MACHINE)
            .open_subkey("SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion")
        {
            Ok(key) => {
                match key.get_value("ProductName") {
                    Ok(product_name) => {
                        format!("Windows {}", product_name.to_string_lossy())
                    }
                    Err(_) => "Windows (Unknown)".to_string(),
                }
            }
            Err(_) => "Windows (Unknown)".to_string(),
        }
    }
    
    /// 获取额外的系统信息
    fn get_additional_info() -> HashMap<String, String> {
        let mut info = HashMap::new();
        
        // 添加 CPU 信息
        info.insert("cpu".to_string(), std::env::consts::ARCH.to_string());
        
        // 添加环境变量信息
        if let Ok(home) = std::env::var("HOME") {
            info.insert("home".to_string(), home);
        }
        
        if let Ok(path) = std::env::var("PATH") {
            info.insert("path".to_string(), path);
        }
        
        info
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    
    #[test]
    fn test_get_system_info() {
        let info = SystemInfo::current();
        
        assert!(!info.os_type.is_empty());
        assert!(!info.os_version.is_empty());
        assert!(!info.arch.is_empty());
    }
    
    #[test]
    fn test_os_compatibility() {
        let info = SystemInfo::current();
        let supported_os = vec!["linux".to_string(), "macos".to_string(), "windows".to_string()];
        
        assert!(info.check_os_compatibility(&supported_os));
    }
    
    #[test]
    fn test_arch_compatibility() {
        let info = SystemInfo::current();
        let supported_arch = vec!["x86_64".to_string(), "aarch64".to_string()];
        
        assert!(info.check_arch_compatibility(&supported_arch));
    }
}
```

---

#### 0.2 更新 mod.rs
**文件**: `common/src/utils/mod.rs`

**操作**: 添加 system_info 模块

```rust
//! 通用工具模块
//!
//! 本模块提供跨层共享的通用工具函数和结构体，包括：
//! - 配置加载和解析
//! - 系统信息检测
//! - 时间处理
//! - 字符串处理
//! - 文件操作
//! - 数据验证
pub mod config;
pub mod system_info;  // 新增
```

---

#### 0.3 更新 common/src/lib.rs
**文件**: `common/src/lib.rs`

**操作**: 确认导出 utils 模块

```rust
pub mod error;
pub mod models;
pub mod utils;  // 确认已存在
```

---

### **步骤 1：创建 GreptimeDB 子模块**

#### 1.1 创建目录
**操作**: 创建 `application/src/services/provisioning/greptimedb/` 目录

```bash
mkdir -p application/src/services/provisioning/greptimedb
```

---

#### 1.2 创建 types.rs
**文件**: `application/src/services/provisioning/greptimedb/types.rs`

**内容**:
```rust
use serde::{Deserialize, Serialize};
use common::utils::system_info::SystemInfo;

/// 检查结果
#[derive(Debug, Serialize)]
pub struct CheckResult {
    /// 是否检查成功
    pub success: bool,
    
    /// 检查消息
    pub message: String,
    
    /// GreptimeDB 版本（如果可用）
    pub version: Option<String>,
    
    /// 是否已启动
    pub is_running: bool,
    
    /// 操作系统信息
    pub os_info: Option<SystemInfo>,
    
    /// 是否需要升级（版本不兼容）
    pub needs_upgrade: bool,
    
    /// 推荐的版本（如果不兼容）
    pub recommended_version: Option<String>,
}

/// 初始化结果
#[derive(Debug, Serialize)]
pub struct InitResult {
    /// 是否初始化成功
    pub success: bool,
    
    /// 初始化消息
    pub message: String,
    
    /// 初始化 ID（用于 WebSocket 连接）
    pub provision_id: Option<String>,
}

/// 版本兼容性规则
#[derive(Debug, Clone)]
pub struct VersionCompatibility {
    /// 支持的操作系统
    pub supported_os: Vec<String>,
    
    /// 支持的架构
    pub supported_arch: Vec<String>,
    
    /// 最低版本要求
    pub min_version: String,
    
    /// 推荐版本
    pub recommended_version: String,
}

/// 兼容性检查结果
struct CompatibilityCheck {
    is_compatible: bool,
    reason: String,
    recommended_version: Option<String>,
}
```

---

#### 1.3 创建 service.rs
**文件**: `application/src/services/provisioning/greptimedb/service.rs`

**内容**:
```rust
use anyhow::{Result, Context};
use uuid::Uuid;
use common::utils::system_info::SystemInfo;

use super::types::*;

/// GreptimeDB 服务
#[derive(Clone)]
pub struct GreptimeDBService {
    config: GreptimeDBConfig,
}

impl GreptimeDBService {
    /// 创建新的 GreptimeDB 服务
    pub fn new(config: GreptimeDBConfig) -> Self {
        Self { config }
    }

    /// 检查 GreptimeDB
    /// 
    /// 检查流程：
    /// 1. 检查是否已启动
    /// 2. 获取操作系统信息
    /// 3. 获取 GreptimeDB 版本
    /// 4. 检查版本兼容性
    /// 
    /// 返回检查结果，包含：
    /// - success: 是否检查成功
    /// - message: 检查消息
    /// - version: GreptimeDB 版本
    /// - is_running: 是否已启动
    /// - os_info: 操作系统信息
    /// - needs_upgrade: 是否需要升级
    /// - recommended_version: 推荐版本
    pub async fn check(&self) -> Result<CheckResult> {
        tracing::info!("开始检查 GreptimeDB");
        
        // 1. 检查是否已启动
        let is_running = self.check_running().await
            .context("检查运行状态失败")?;
        
        if is_running {
            tracing::info!("GreptimeDB 已在运行中");
            return Ok(CheckResult {
                success: true,
                message: "GreptimeDB 已在运行中".to_string(),
                version: None,
                is_running: true,
                os_info: None,
                needs_upgrade: false,
                recommended_version: None,
            });
        }
        
        // 2. 获取操作系统信息（使用系统检测工具）
        let os_info = SystemInfo::current();
        tracing::info!("当前系统: {} {} {}", os_info.os_type, os_info.os_version, os_info.arch);
        
        // 3. 连接并获取版本
        let version = self.get_version().await
            .context("获取 GreptimeDB 版本失败")?;
        
        tracing::info!("GreptimeDB 版本: {}", version);
        
        // 4. 检查版本兼容性
        let compatibility = self.check_compatibility(&version, &os_info);
        
        if !compatibility.is_compatible {
            tracing::warn!("GreptimeDB 版本 {} 不兼容当前系统", version);
            return Ok(CheckResult {
                success: false,
                message: format!(
                    "GreptimeDB 版本 {} 不兼容当前操作系统 {} {}",
                    version, os_info.os_type, os_info.os_version
                ),
                version: Some(version),
                is_running: false,
                os_info: Some(os_info),
                needs_upgrade: true,
                recommended_version: Some(compatibility.recommended_version),
            });
        }
        
        // 5. 版本兼容
        tracing::info!("GreptimeDB 版本兼容");
        Ok(CheckResult {
            success: true,
            message: format!(
                "GreptimeDB {} 与当前系统兼容",
                version
            ),
            version: Some(version),
            is_running: false,
            os_info: Some(os_info),
            needs_upgrade: false,
            recommended_version: None,
        })
    }

    /// 初始化 GreptimeDB
    /// 
    /// 执行 GreptimeDB 的初始化操作
    pub async fn init(&self) -> Result<InitResult> {
        tracing::info!("开始初始化 GreptimeDB");
        
        // TODO: 实现实际的初始化逻辑
        // 1. 建立连接
        // 2. 创建表
        // 3. 初始化数据
        
        let provision_id = Uuid::new_v4().to_string();
        
        Ok(InitResult {
            success: true,
            message: "GreptimeDB 初始化成功".to_string(),
            provision_id: Some(provision_id),
        })
    }

    /// 检查是否已启动
    async fn check_running(&self) -> Result<bool> {
        // TODO: 实现实际的运行状态检查
        // 方案 1: 检查端口是否被占用
        // 方案 2: 发送 ping 请求
        // 方案 3: 检查进程是否存在
        
        Ok(false)
    }

    /// 获取 GreptimeDB 版本
    async fn get_version(&self) -> Result<String> {
        // TODO: 实现实际的版本查询
        // 方案 1: 调用 GreptimeDB HTTP API
        // 方案 2: 查询系统表
        
        Ok("0.10.0".to_string())
    }

    /// 检查版本兼容性
    fn check_compatibility(&self, version: &str, os_info: &SystemInfo) -> CompatibilityCheck {
        // 预定义的兼容性规则
        const COMPATIBILITY_RULES: &[(&str, VersionCompatibility)] = &[
            ("0.10.0", VersionCompatibility {
                supported_os: vec![
                    "linux".to_string(),
                    "macos".to_string(),
                    "windows".to_string(),
                ],
                supported_arch: vec![
                    "x86_64".to_string(),
                    "aarch64".to_string(),
                ],
                min_version: "0.10.0".to_string(),
                recommended_version: "0.10.0".to_string(),
            }),
            ("0.9.0", VersionCompatibility {
                supported_os: vec!["linux".to_string()],
                supported_arch: vec!["x86_64".to_string()],
                min_version: "0.9.0".to_string(),
                recommended_version: "0.10.0".to_string(),
            }),
        ];
        
        // 查找匹配的兼容性规则
        for (rule_version, compatibility) in COMPATIBILITY_RULES {
            if version == *rule_version {
                // 使用系统检测工具检查操作系统兼容性
                if !os_info.check_os_compatibility(&compatibility.supported_os) {
                    return CompatibilityCheck {
                        is_compatible: false,
                        reason: format!(
                            "操作系统 {} 不支持，支持的系统: {:?}",
                            os_info.os_type, compatibility.supported_os
                        ),
                        recommended_version: Some(compatibility.recommended_version.clone()),
                    };
                }
                
                // 使用系统检测工具检查架构兼容性
                if !os_info.check_arch_compatibility(&compatibility.supported_arch) {
                    return CompatibilityCheck {
                        is_compatible: false,
                        reason: format!(
                            "架构 {} 不支持，支持的架构: {:?}",
                            os_info.arch, compatibility.supported_arch
                        ),
                        recommended_version: Some(compatibility.recommended_version.clone()),
                    };
                }
                
                // 兼容
                return CompatibilityCheck {
                    is_compatible: true,
                    reason: String::new(),
                    recommended_version: Some(compatibility.recommended_version.clone()),
                };
            }
        }
        
        // 未找到匹配的规则，默认不兼容
        CompatibilityCheck {
            is_compatible: false,
            reason: format!("未知的 GreptimeDB 版本: {}", version),
            recommended_version: None,
        }
    }
}

/// GreptimeDB 配置
#[derive(Debug, Clone)]
pub struct GreptimeDBConfig {
    pub addr: String,
    pub database: String,
    pub username: Option<String>,
    pub password: Option<String>,
}
```

---

#### 1.4 创建 mod.rs
**文件**: `application/src/services/provisioning/greptimedb/mod.rs`

**内容**:
```rust
pub mod service;
pub mod types;

pub use service::GreptimeDBService;
pub use types::*;
```

---

#### 1.5 更新 provisioning/mod.rs
**文件**: `application/src/services/provisioning/mod.rs`

**操作**: 添加 greptimedb 子模块

```rust
pub mod service;
pub mod types;
pub mod greptimedb;  // 新增

pub use service::ProvisioningService;
pub use types::*;
```

---

### **步骤 2：更新 ProvisioningService**

#### 2.1 更新 service.rs
**文件**: `application/src/services/provisioning/service.rs`

**操作**: 集成 GreptimeDBService

```rust
use super::greptimedb::GreptimeDBService;  // 新增导入

/// 初始化服务
#[derive(Clone)]
pub struct ProvisioningService {
    /// 配置
    config: ProvisioningConfig,
    
    /// 当前初始化会话
    session: Arc<RwLock<Option<ProvisioningSession>>>,
    
    /// 连接池
    connection_pool: Arc<ConnectionPool>,
    
    /// GreptimeDB 服务  // 新增字段
    greptimedb_service: GreptimeDBService,
}

impl ProvisioningService {
    /// 创建新的初始化服务
    pub fn new(
        config: ProvisioningConfig,
        connection_pool: Arc<ConnectionPool>,
        greptimedb_service: GreptimeDBService,  // 新增参数
    ) -> Self {
        Self {
            config,
            session: Arc::new(RwLock::new(None)),
            connection_pool,
            greptimedb_service,  // 新增字段
        }
    }
    
    /// 检查 GreptimeDB
    pub async fn check_greptimedb(&self) -> Result<CheckResult, String> {
        self.greptimedb_service.check().await
            .map_err(|e| e.to_string())
    }
    
    /// 初始化 GreptimeDB
    pub async fn init_greptimedb(&self) -> Result<InitResult, String> {
        self.greptimedb_service.init().await
            .map_err(|e| e.to_string())
    }
}
```

---

### **步骤 3：更新 Handler 层**

#### 3.1 更新 greptimedb.rs
**文件**: `api/src/handlers/http/system/greptimedb.rs`

**内容**:
```rust
use axum::{Json, extract::State};
use crate::ApiState;
use application::services::provisioning::{ProvisioningService, CheckResult, InitResult};

/// GreptimeDB 检查处理函数
pub async fn handle_greptimedb_check(
    State(state): State<ApiState>,
) -> Json<CheckResult> {
    tracing::info!("处理 GreptimeDB 检查请求");
    
    match state.provisioning_service.check_greptimedb().await {
        Ok(result) => {
            tracing::info!("GreptimeDB 检查完成: {:?}", result);
            Json(result)
        }
        Err(e) => {
            tracing::error!("检查 GreptimeDB 失败: {}", e);
            Json(CheckResult {
                success: false,
                message: format!("检查失败: {}", e),
                version: None,
                is_running: false,
                os_info: None,
                needs_upgrade: false,
                recommended_version: None,
            })
        }
    }
}

/// GreptimeDB 初始化处理函数
pub async fn handle_greptimedb_init(
    State(state): State<ApiState>,
) -> Json<InitResult> {
    tracing::info!("处理 GreptimeDB 初始化请求");
    
    match state.provisioning_service.init_greptimedb().await {
        Ok(result) => {
            tracing::info!("GreptimeDB 初始化完成: {:?}", result);
            Json(result)
        }
        Err(e) => {
            tracing::error!("初始化 GreptimeDB 失败: {}", e);
            Json(InitResult {
                success: false,
                message: format!("初始化失败: {}", e),
                provision_id: None,
            })
        }
    }
}
```

---

#### 3.2 更新 system/mod.rs
**文件**: `api/src/handlers/http/system/mod.rs`

**操作**: 确认导出

```rust
pub mod health_check;
pub mod initialize;
pub mod health;
pub mod metrics;
pub mod events;
pub mod provision_auth;
pub mod provisioning;
pub mod greptimedb;  // 确认已存在

pub use health_check::handle_health_check;
pub use initialize::handle_initialize;
pub use health::handle_get_health;
pub use metrics::handle_get_metrics;
pub use events::handle_get_events;
pub use provision_auth::handle_provision_auth;
pub use provisioning::{handle_provision_start, handle_provision_progress};
pub use greptimedb::{handle_greptimedb_check, handle_greptimedb_init};  // 确认已存在
```

---

### **步骤 4：更新 ApiState**

#### 4.1 更新 api/src/lib.rs
**文件**: `api/src/lib.rs`

**操作**: 移除 GreptimeDBService（已集成到 ProvisioningService）

```rust
/// API 状态
#[derive(Clone)]
pub struct ApiState {
    pub protocol_service: application::ProtocolService,
    pub upstream_client: UpstreamClient,
    pub config: AppConfig,
    pub provision_manager: ProvisionManager,
    pub provisioning_service: application::ProvisioningService,
    pub connection_pool: Arc<ConnectionPool>,
    // 移除 greptimedb_service 字段
}

/// 启动 HTTP API 服务器
pub async fn start_http_server(
    config: &common::models::AppConfig,
    state: ApiState,
) -> anyhow::Result<()> {
    // ... 现有代码 ...
}
```

---

#### 4.2 更新 main.rs
**文件**: `edge-conductor/src/main.rs`

**操作**: 创建 GreptimeDBService 并传入 ProvisioningService

```rust
use application::services::provisioning::greptimedb::GreptimeDBConfig;  // 新增导入

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    // ... 现有代码 ...
    
    // 创建 GreptimeDB 配置
    let greptimedb_config = GreptimeDBConfig {
        addr: config.greptimedb.addr.clone(),
        database: config.greptimedb.database.clone(),
        username: config.greptimedb.username.clone(),
        password: config.greptimedb.password.clone(),
    };
    
    // 创建 GreptimeDB 服务
    let greptimedb_service = GreptimeDBService::new(greptimedb_config);
    
    // 创建 Provisioning 服务（传入 GreptimeDB 服务）
    let provisioning_service = ProvisioningService::new(
        config.provisioning.clone(),
        connection_pool.clone(),
        greptimedb_service,  // 新增参数
    );
    
    // 创建 API 状态
    let state = ApiState {
        // ... 现有字段 ...
        provisioning_service,  // 已包含 GreptimeDB 服务
    };
    
    // ... 现有代码 ...
}
```

---

### **步骤 5：添加配置**

#### 5.1 更新 config.toml
**文件**: `edge-conductor/config.toml`

**操作**: 添加 GreptimeDB 配置

```toml
# ========================================
# GreptimeDB 配置
# ========================================
[greptimedb]
# GreptimeDB 地址
addr = "127.0.0.1:4000"
# 数据库名称
database = "edge_conductor"
# 用户名（可选）
username = ""
# 密码（可选）
password = ""
```

---

#### 5.2 更新 config.rs
**文件**: `common/src/models/config.rs`

**操作**: 添加 GreptimeDBConfig 结构

```rust
/// GreptimeDB 配置
#[derive(Debug, Deserialize, Serialize, Clone)]
pub struct GreptimeDBConfig {
    /// GreptimeDB 地址
    pub addr: String,
    /// 数据库名称
    pub database: String,
    /// 用户名（可选）
    #[serde(default)]
    pub username: String,
    /// 密码（可选）
    #[serde(default)]
    pub password: String,
}

/// 应用程序配置
#[derive(Debug, Deserialize, Serialize, Clone)]
pub struct AppConfig {
    pub http: HttpConfig,
    pub websocket: WebSocketConfig,
    pub cors: CorsConfig,
    pub upstream: UpstreamConfig,
    pub auth: AuthConfig,
    pub provisioning: ProvisioningConfig,
    pub greptimedb: GreptimeDBConfig,  // 新增
}
```

---

## 📊 实施检查清单

### **优先级 1：核心功能**
- [ ] 创建 `common/src/utils/system_info.rs` 文件
- [ ] 更新 `common/src/utils/mod.rs` 添加 system_info 模块
- [ ] 更新 `common/src/lib.rs` 确认导出 utils 模块
- [ ] 创建 `application/src/services/provisioning/greptimedb/` 目录
- [ ] 创建 `types.rs` 文件
- [ ] 创建 `service.rs` 文件
- [ ] 创建 `mod.rs` 文件
- [ ] 更新 `provisioning/mod.rs`
- [ ] 更新 `ProvisioningService` 添加 `greptimedb_service` 字段
- [ ] 实现 `check_greptimedb()` 方法
- [ ] 实现 `init_greptimedb()` 方法
- [ ] 实现 `check_running()` 方法
- [ ] 实现 `get_version()` 方法
- [ ] 实现 `check_compatibility()` 方法
- [ ] 更新 `greptimedb.rs` Handler
- [ ] 更新 `system/mod.rs` 导出
- [ ] 更新 `api/src/lib.rs` ApiState（移除 greptimedb_service）
- [ ] 更新 `main.rs` 创建 GreptimeDBService 并传入 ProvisioningService
- [ ] 添加 GreptimeDB 配置到 `config.toml`
- [ ] 更新 `config.rs` 添加配置结构

### **优先级 2：基础设施**
- [ ] 实现 `infrastructure/greptime/engine.rs`
- [ ] 实现 `infrastructure/greptime/error.rs`
- [ ] 实现 `infrastructure/greptime/schema.rs`
- [ ] 添加连接池
- [ ] 添加重试逻辑

### **优先级 3：增强功能**
- [ ] 添加单元测试
- [ ] 添加集成测试
- [ ] 添加性能监控
- [ ] 添加文档

---

## 🔗 相关文件

### **后端 API 文档**
- API 路由: `/Users/liwenchao/rustpro/edge-conductor/api/src/routes/http/system/mod.rs`
- Handler 文件: `/Users/liwenchao/rustpro/edge-conductor/api/src/handlers/http/system/greptimedb.rs`

### **前端实施文档**
- WebSocket 前端实施: `/Users/liwenchao/rustpro/gateway-console/doc/实施文档/WebSocket前端实施文档.md`

### **配置文件**
- 应用配置: `/Users/liwenchao/rustpro/edge-conductor/config.toml`
- 配置模型: `/Users/liwenchao/rustpro/edge-conductor/common/src/models/config.rs`

---

## 📝 注意事项

1. **模块化设计**
   - 系统检测工具放在 `common/src/utils/system_info.rs` 中
   - GreptimeDB 相关代码放在 `provisioning/greptimedb/` 子模块中
   - ProvisioningService 管理整体流程
   - GreptimeDBService 提供具体实现

2. **系统检测工具**
   - 使用 `SystemInfo::current()` 获取当前系统信息
   - 使用 `os_info.check_os_compatibility()` 检查操作系统兼容性
   - 使用 `os_info.check_arch_compatibility()` 检查架构兼容性
   - 支持跨平台检测（Linux、macOS、Windows）
   - 可复用于其他组件（SQLite、MQTT等）

3. **版本兼容性规则**
   - 当前硬编码在代码中
   - 后续可以考虑从配置文件或远程 API 读取
   - 确保规则与实际 GreptimeDB 版本一致

4. **运行状态检查**
   - 当前返回模拟数据
   - 需要实现实际的检查逻辑
   - 可以考虑检查端口、进程或发送 ping

5. **版本获取**
   - 当前返回模拟数据
   - 需要实现实际的版本查询
   - 可以考虑调用 GreptimeDB HTTP API

6. **错误处理**
   - 使用 `anyhow::Context` 提供详细的错误信息
   - 确保所有错误都有适当的日志记录

7. **配置管理**
   - 确保 `config.toml` 中的配置正确
   - 敏感信息（用户名、密码）应该有默认值
   - 考虑使用环境变量覆盖配置

---

## 🎯 下一步

完成优先级 1 的所有任务后，GreptimeDB 检查功能将具备基本能力。可以根据实际使用情况，选择性地实施优先级 2 和 3 的优化项。

完成 GreptimeDB 检查后，可以继续实施：
- SQLite 检查功能（在 `provisioning/sqlite/` 子模块中）
- MQTT 检查功能（在 `provisioning/mqtt/` 子模块中）
- Components 检查功能（在 `provisioning/components/` 子模块中）

这些功能的实施流程与 GreptimeDB 类似，遵循相同的模块化设计模式。
