# Predictive Maintenance for Smart Office Systems

> **Author:** Oluborode Sijibomi Kolade  
> **Department:** Mechatronics Engineering, Federal University Oye-Ekiti (FUOYE)  
> **Domain:** Industrial Internet of Things (IIoT), Smart Infrastructure & Predictive Maintenance  

---

## 📌 Executive Summary

Modern smart buildings rely heavily on interconnected IoT sensor networks and Mechatronic subsystems (HVAC, Elevators, Power Backups, Lighting, Security, and Network infrastructure). Unplanned equipment downtime leads to severe operational disruptions, elevated energy costs, and premature hardware degradation.

This repository implements a **two-stage predictive maintenance and optimization framework**:
1. **Stage 1 (Failure Classification):** Predicts component failure risk ($1 = \text{Failure}$, $0 = \text{Operational}$) using operational, environmental, and network telemetry under severe class imbalance ($7.3\%$ failure rate).
2. **Stage 2 (Multi-Target Performance Regression):** Estimates continuous health and performance metrics for operational equipment to derive **optimal maintenance schedules** (in days) per subsystem and building.

---

## 🏗️ System Architecture & Workflow

```mermaid
flowchart TD
    A[Smart Office IoT Sensors & Telemetry] --> B[Exploratory Data Analysis & Preprocessing]
    B --> C[Imputation, Encoding & Feature Scaling]
    C --> D[Stratified Train-Test Split 80/20]
    D --> E[Stage 1: Failure Classification]
    E -->|Balanced Class Weights| F[Models: Logistic Reg, Decision Tree, Random Forest, SVM]
    D --> G[Stage 2: Performance Regression]
    G -->|Filtered: Failure = 0| H[Targets: System Uptime, Energy Efficiency, Reliability, Optimal Interval]
    H --> I[Regressors: Linear, Random Forest, Gradient Boosting]
    F --> J[Alerts & Early Anomaly Detection]
    I --> K[Dynamic Building Maintenance Schedule]
```

---

## 📂 Dataset Overview

The dataset (`smart_office_dataset.csv`) consists of **3,008 IoT telemetry records** across **18 features**:

* **Identification:** `record_id`, `building_id` (Buildings A–E), `subsystem_type` (HVAC, Lighting, Network, Security, Power Backup, Elevator).
* **Operational Telemetry:** `equipment_age_months`, `energy_consumption_kwh`, `temperature_stability_score`, `humidity_pct`, `days_since_last_maintenance`, `maintenance_frequency_per_year`.
* **Network & Health Stats:** `network_latency_ms`, `packet_loss_pct`, `error_log_count_30d`, `historical_uptime_pct`.
* **Classification Target:** `failure` (Binary: 0 = Healthy, 1 = Failed).
* **Regression Targets:** `system_uptime_pct`, `energy_efficiency_score`, `reliability_score`, `optimal_maintenance_interval_days`.

---

## 📊 Key Experimental Results

### Stage 1: Classification Performance (Failure Prediction)
* **Class Distribution:** 92.7% No Failure vs. 7.3% Failure.
* **Decision Tree Classifier** achieved the highest overall F1-score (~0.20) under balanced class weighting.
* **Logistic Regression** delivered an ROC-AUC score of **0.6970**, establishing a strong baseline for probabilistic risk estimation.

### Stage 2: Regression Insights
* Key predictive drivers for maintenance intervals:
  * **Days Since Last Maintenance:** Failed units averaged **100.5 days** vs. **69.1 days** for healthy units (+31.4 days overdue).
  * **Equipment Age:** Failed components were on average **8.9 months older**.
  * **Reliability & Energy Efficiency:** Dropped by ~7.5 points and ~6.0 points respectively prior to breakdown.

---

## 🛠️ Installation & Setup

1. **Clone the repository:**
   ```bash
   git clone https://github.com/Sijibomi02/the-cage-2026.git
   cd the-cage-2026
   ```

2. **Install dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

3. **Launch Jupyter Notebook:**
   ```bash
   jupyter notebook smart_office_predictive_maintenance.ipynb
   ```

---

## 📄 Dependencies
- Python 3.8+
- Pandas
- NumPy
- Scikit-Learn
- Matplotlib
- Seaborn
- Jupyter Notebook
