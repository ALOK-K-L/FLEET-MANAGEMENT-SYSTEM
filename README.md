# Fleet Management System

A comprehensive College Bus Fee Management System tailored for educational institutions. This system features role-based dashboards, interactive bus route mapping using Leaflet, and a streamlined fee payment gateway for students.

## 🚀 Features

- **Student Dashboard**: View assigned bus routes, real-time tracking maps, and fee payment status. Includes payment history and downloadable digital receipts.
- **Admin Dashboard**: Manage bus seats, allocate routes, manage students and staff, and monitor overall system capacity.
- **Accountant Dashboard**: Handle payments, view daily transactions, and generate CSV reports for financial tracking.
- **Interactive Mapping**: Real-time visualization of bus stops, routes, and college location using `react-leaflet`.
- **Payment Gateway**: Seamless payment interface supporting full and partial annual fee payments.

## 🛠️ Tech Stack

- **Frontend**: React.js, Vite
- **Mapping**: Leaflet, React-Leaflet
- **Styling**: Tailwind CSS (with Lucide React Icons)
- **Backend Setup**: Ready for integration with PHP APIs

## 📦 Getting Started

### Prerequisites

- Node.js (v16 or higher)
- npm or yarn

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/ALOK-K-L/FLEET-MANAGEMENT-SYSTEM.git
   ```

2. Navigate to the client directory:
   ```bash
   cd client
   ```

3. Install the dependencies:
   ```bash
   npm install
   ```

4. Configure the environment variables:
   Copy the example environment file and update the API URLs if necessary.
   ```bash
   cp .env.example .env
   ```

5. Start the development server:
   ```bash
   npm run dev
   ```

## 🔒 Security

All external API endpoints are configured via environment variables to ensure secure deployments. Do not commit your `.env` file.

## 📄 License

This project is licensed under the MIT License.
