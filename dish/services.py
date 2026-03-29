from django.db import transaction
from django.shortcuts import get_object_or_404

from account.models import Account
from common.services import model_update
from dish.models import Dish, Product


def product_create(*, data: dict, user: Account) -> Product:
    return Product.objects.create(**data, owner=user)


@transaction.atomic
def product_update(*, product: Product, data: dict) -> Product:
    fields = ["name", "description", "is_public", "calories", "carbohydrates", "proteins", "fats", "photo"]
    product, _ = model_update(instance=product, fields=fields, data=data)
    return product


def product_get_or_404(product_id: int) -> Product:
    return get_object_or_404(Product, id=product_id)


@transaction.atomic
def dish_create(*, data: dict, user: Account) -> Dish:
    product_ids = data.pop("product_ids", [])
    dish = Dish.objects.create(**data, owner=user)
    if product_ids:
        dish.products.set(product_ids)
    return dish


@transaction.atomic
def dish_update(*, dish: Dish, data: dict) -> Dish:
    product_ids = data.pop("product_ids", None)
    fields = ["name", "description", "receipt", "is_public", "calories", "carbohydrates", "proteins", "fats", "photo"]
    dish, _ = model_update(instance=dish, fields=fields, data=data)
    if product_ids is not None:
        dish.products.set(product_ids)
    return dish


def dish_get_or_404(dish_id: int) -> Dish:
    return get_object_or_404(Dish, id=dish_id)
