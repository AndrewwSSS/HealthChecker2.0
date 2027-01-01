from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework.exceptions import ValidationError

from account.models import Account
from common.files import delete_file_after_commit
from common.services import model_update
from dish.models import Dish, Product
from dish.selectors import product_list


def _check_name_free(model, *, name: str, owner: Account, exclude_id: int | None = None) -> None:
    """Own names must be unique (unique_*_name_per_owner); say so before the database does."""
    taken = model.objects.filter(owner=owner, name=name).exclude(id=exclude_id).exists()
    if taken:
        label = model._meta.verbose_name
        raise ValidationError({"name": [f"You already have a {label} with this name."]})


def product_create(*, data: dict, user: Account) -> Product:
    _check_name_free(Product, name=data["name"], owner=user)
    return Product.objects.create(**data, owner=user)


@transaction.atomic
def product_update(*, product: Product, data: dict) -> Product:
    if "name" in data:
        _check_name_free(Product, name=data["name"], owner=product.owner, exclude_id=product.id)
    fields = ["name", "description", "is_public", "calories", "carbohydrates", "proteins", "fats", "photo"]
    old_photo = product.photo
    product, _ = model_update(instance=product, fields=fields, data=data)
    if product.photo != old_photo:
        delete_file_after_commit(old_photo)
    return product


def product_get_or_404(product_id: int) -> Product:
    return get_object_or_404(Product, id=product_id)


def _usable_product_ids(product_ids: list[int], user: Account) -> list[int]:
    """Ingredients must be products the user may see: their own, system or public ones."""
    wanted = set(product_ids)
    found = set(product_list(user=user).filter(id__in=wanted).values_list("id", flat=True))
    if wanted - found:
        # Same answer for "doesn't exist" and "private", so IDs of others' products stay hidden.
        raise ValidationError({"product_ids": ["Some ingredients don't exist or aren't available to you."]})
    return list(found)


@transaction.atomic
def dish_create(*, data: dict, user: Account) -> Dish:
    _check_name_free(Dish, name=data["name"], owner=user)
    product_ids = _usable_product_ids(data.pop("product_ids", []), user)
    dish = Dish.objects.create(**data, owner=user)
    if product_ids:
        dish.products.set(product_ids)
    return dish


@transaction.atomic
def dish_update(*, dish: Dish, data: dict) -> Dish:
    if "name" in data:
        _check_name_free(Dish, name=data["name"], owner=dish.owner, exclude_id=dish.id)
    product_ids = data.pop("product_ids", None)
    if product_ids is not None:
        # Only the owner can update a dish, so their visibility applies.
        product_ids = _usable_product_ids(product_ids, dish.owner)
    fields = ["name", "description", "receipt", "is_public", "calories", "carbohydrates", "proteins", "fats", "photo"]
    old_photo = dish.photo
    dish, _ = model_update(instance=dish, fields=fields, data=data)
    if dish.photo != old_photo:
        delete_file_after_commit(old_photo)
    if product_ids is not None:
        dish.products.set(product_ids)
    return dish


def dish_get_or_404(dish_id: int) -> Dish:
    return get_object_or_404(Dish, id=dish_id)
