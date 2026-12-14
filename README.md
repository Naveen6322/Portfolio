# Naveen Ram RM — Portfolio

Premium Django portfolio for a junior video editor and graphic designer.

## Run locally

```powershell
cd "F:\Portfolio Design"
.venv\Scripts\Activate.ps1
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

Open:

- Website: http://127.0.0.1:8000/
- Admin: http://127.0.0.1:8000/admin/

## Add portfolio content

Create categories in Django admin:

- Video Edits — slug: `video-edits`
- Reels — slug: `reels`
- Thumbnails — slug: `thumbnails`
- Posters — slug: `posters`

Then add `Project` records with a category, thumbnail, optional video URL or file, order and featured status.

Contact submissions appear as `ContactMessage` records in the admin.

## Placeholders

Replace marked placeholders for:

- `[my email]`
- `[my video editing software]`
- Profile photograph
- Creative start date
- CV file
