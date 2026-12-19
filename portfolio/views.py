from django.contrib import messages
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.shortcuts import redirect, render

from .models import Category, ContactMessage, Project


def index(request):
    if request.method == 'POST':
        name = request.POST.get('name', '').strip()
        email = request.POST.get('email', '').strip()
        message = request.POST.get('message', '').strip()

        if not name or not email or not message:
            messages.error(request, 'Please complete all fields.')
        else:
            try:
                validate_email(email)
            except ValidationError:
                messages.error(request, 'Please enter a valid email address.')
            else:
                ContactMessage.objects.create(
                    name=name,
                    email=email,
                    message=message,
                )
                messages.success(request, 'Thanks! Your message has been sent.')
                return redirect('portfolio:index')

    projects = Project.objects.select_related('category').all()

    context = {
        'categories': Category.objects.all(),
        'projects': projects,
    }
    # The new scroll-driven portfolio is a standalone template.
    return render(request, 'portfolio/index.html', context)
