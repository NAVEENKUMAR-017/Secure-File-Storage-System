# SecureVault

SecureVault is a secure cloud file storage and sharing application that enables users to upload, store, and access encrypted files safely. The system uses AES-256-GCM encryption, OTP verification, and JWT authentication to ensure data confidentiality and secure user access.

## Features

- Secure user registration and login
- OTP-based email verification
- JWT authentication and authorization
- AES-256-GCM file encryption
- Secure file upload and download
- Protected file storage
- User-friendly web interface
- RESTful API architecture

## Tech Stack

### Frontend
- React.js
- Vite
- JavaScript
- HTML5
- CSS3

### Backend
- Python
- Flask
- Flask-CORS
- JWT Authentication

### Security
- AES-256-GCM Encryption
- OTP Verification
- Secure Password Hashing
- JWT Tokens

## Project Structure

```
secure-storage/
│
├── frontend/
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── vite.config.js
│
├── backend/
│   ├── app.py
│   ├── requirements.txt
│   ├── uploads/
│   └── database/
│
└── README.md
```

## Installation

### Clone Repository

```bash
git clone https://github.com/yourusername/securevault.git
cd securevault
```

## Backend Setup

Navigate to backend:

```bash
cd backend
```

Create virtual environment:

```bash
python3 -m venv venv
```

Activate virtual environment:

```bash
source venv/bin/activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Run backend server:

```bash
python app.py
```

Backend URL:

```
http://localhost:5050
```

## Frontend Setup

Open a new terminal:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Run frontend:

```bash
npm run dev
```

Frontend URL:

```
http://localhost:5173
```

## Workflow

1. Register a new account.
2. Verify account using OTP.
3. Login securely.
4. Upload files.
5. Files are encrypted before storage.
6. Download and access files securely.

## Security Features

- AES-256-GCM encryption for file protection
- JWT-based authentication
- OTP verification during login
- Secure password hashing
- Protected API endpoints
- Access control mechanisms

## Future Enhancements

- Blockchain-based audit logging
- Proxy Re-Encryption (PRE)
- Zero-Knowledge Proof Authentication
- AWS S3 Integration
- File sharing permissions
- Multi-factor authentication

## Author

Naveenkumar M

## License

This project is licensed under the MIT License.
