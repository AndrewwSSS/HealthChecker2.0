from django.urls import path

from account.views import UserCreateApi, UserDetailApi, UserListApi, UserUpdateApi

urlpatterns = [
    path("users/", UserListApi.as_view(), name="user-list"),
    path("users/create/", UserCreateApi.as_view(), name="user-create"),
    path("users/<int:user_id>/", UserDetailApi.as_view(), name="user-detail"),
    path("users/<int:user_id>/update/", UserUpdateApi.as_view(), name="user-update"),
]
