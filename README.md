# CodeMentor

**Team 7 · AI-powered coding practice assistant**

CodeMentor helps a beginner understand what their program is doing and why it might fail. Paste a snippet, share an error message or ask a question. The same editor accepts any combination of the three, with automatic language detection or a choice of Python, JavaScript and Java.

**AI suggestions can be wrong. CodeMentor never runs, compiles or verifies your code.** Submissions go to the configured AI provider. Remove credentials and personal data before submitting.

![CodeMentor editor showing a Python subtraction example and a learner question during development](assets/editor.webp)

## Try a lesson

1. Open **Editor**, choose Python and paste the example below. Ask “Why can’t I read the third item?”
2. Select **Analyze**. Read the likely cause and look at the position the tutor identifies.
3. Choose **Show hint**. Work out which positions exist, then select **Reveal correction** to compare your answer.
4. Generate three practice questions. Each question has a separate hint and sample answer, initially hidden.
5. Reopen the session from **History**. Filter by language or difficulty, rate the explanation or adjust the assigned difficulty. Deleting a session also deletes its exercises.

```python
nums = [1, 2, 3]
print(nums[3])
```

The list has three items. Python counts positions from zero, so its last position is 2. If the intended result is unclear, the tutor can ask for more context. It can also explain a concept or report that it found no error.

## Run locally

Use the complete application checkout, with `backend/manage.py`, `backend/requirements.txt` and `frontend/package.json`. The commands below use PowerShell and start in the repository root. Use Git, Python 3.11 (the challenge requires 3.10+), MySQL 8.x and a Node.js version compatible with the project's Vite dependency, with npm. The backend uses Django 4.x and Django REST Framework. The frontend uses React, Vite, Bootstrap 5 and CSS.

### 1. Prepare MySQL

In MySQL Workbench, connect to your local server. Run the following statement using an account with permission to create a database. Give the application's local database account access to that schema.

```sql
CREATE DATABASE IF NOT EXISTS codementor_dev
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 2. Configure the backend

Create `backend/.env` from the project's example if available. Keep any additional settings required by Django. Replace these placeholders locally. The model below matches the documented live tests.

```dotenv
DB_NAME=codementor_dev
DB_USER=your_local_mysql_user
DB_PASSWORD=your_local_mysql_password
DB_HOST=127.0.0.1
DB_PORT=3306
AI_PROVIDER=groq
AI_API_KEY=your_private_provider_key
AI_MODEL=openai/gpt-oss-20b
AI_API_URL=https://api.groq.com/openai/v1/chat/completions
AI_TIMEOUT=30
```

Keep `.env` in `.gitignore`. Never put passwords or model keys in the frontend. Check that `git ls-files backend/.env` returns no tracked file.

### 3. Start Django in terminal one

```powershell
cd backend
py -3.11 -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python manage.py check
python manage.py migrate
python manage.py runserver
```

On macOS or Linux, use `python3 -m venv venv` and `source venv/bin/activate` for environment setup. Migrations create the application tables and Django's supporting tables. Check [session history](http://127.0.0.1:8000/api/sessions/) for a JSON response. A fresh database can return an empty list.

### 4. Start React in terminal two

```powershell
cd frontend
npm install
npm run dev
```

Open the URL Vite prints, usually [localhost:5173](http://localhost:5173/). Keep both terminals running. If the browser blocks the request, compare the frontend API base URL with the Django address and check that Django allows the exact frontend origin, including its port.

## How the application works

The editor sends at least one nonblank field. The limits are 5,000 characters for code, 2,000 for an error and 500 for a question. Django checks the submission, sends the relevant teaching instructions and student data to the model, then validates the JSON. MySQL stores the result in `debug_sessions`. The `practice_questions` table links each exercise to one session.

| Method and route | Purpose | AI usage |
|---|---|---|
| `POST /api/sessions/` | Analyze and save a valid submission | New analysis |
| `GET /api/sessions/` | Newest first, with optional `language` and `difficulty` filters | None |
| `GET /api/sessions/{id}/` | Restore a session and its exercises | None |
| `PATCH /api/sessions/{id}/` | Update `helpful` or `difficulty` | None |
| `DELETE /api/sessions/{id}/` | Delete a session and its exercises | None |
| `POST /api/sessions/{id}/practice/` | Generate three exercises or reuse an existing set | Only for a new set |

A successful analysis returns HTTP 201. Invalid input returns 400. An unavailable model or unusable AI response returns 502. Check the input limits or provider configuration before retrying. Revealing saved hints and answers requires no new AI call.

## Testing and limits

Run `npm run build` from the frontend. Run `python manage.py test` from the backend with a separate local test database and mocked AI calls. Never use shared organizer data for destructive tests. Independently check reviewed corrections outside the app.

CodeMentor supports one local learner. It has no accounts, code execution, grading or streaming. A plausible explanation can still contain an incorrect prediction, and a hint can reveal too much. See [evaluation evidence](EVALUATION.md) and [technical decisions](DECISIONS.md).
