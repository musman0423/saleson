"use strict";

const DATABASE_NAME = "saleson-marketplace";
const DATABASE_VERSION = 1;
const STORE_NAME = "products";
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const PRODUCTS_PER_PAGE = 9;
const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/gif", "image/webp"]);

const form = document.querySelector("#listing-form");
const productList = document.querySelector("#product-list");
const listingCount = document.querySelector("#listing-count");
const emptyState = document.querySelector("#empty-state");
const pagination = document.querySelector("#pagination");
const previousPageButton = document.querySelector("#previous-page");
const nextPageButton = document.querySelector("#next-page");
const pageStatus = document.querySelector("#page-status");
const imageInput = document.querySelector("#product-image");
const imageLabel = document.querySelector("#image-label");
const imagePreview = document.querySelector("#image-preview");
const sellerEmailInput = document.querySelector("#seller-email");
const sellerPhoneInput = document.querySelector("#seller-phone");
const formMessage = document.querySelector("#form-message");
const submitButton = form.querySelector('button[type="submit"]');
const submitLabel = submitButton.querySelector(".submit-label");
const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

let databasePromise;
let previewUrl;
let products = [];
let currentPage = 1;
const productImageUrls = new Set();

function openDatabase() {
  if (!("indexedDB" in window)) {
    return Promise.reject(new Error("This browser does not support saving listings."));
  }

  if (!databasePromise) {
    databasePromise = new Promise((resolve, reject) => {
      const request = window.indexedDB.open(DATABASE_NAME, DATABASE_VERSION);

      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains(STORE_NAME)) {
          database.createObjectStore(STORE_NAME, { keyPath: "id" });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("Could not open the listings database."));
      request.onblocked = () => reject(new Error("The listings database is busy. Close other Saleson tabs and try again."));
    });
  }

  return databasePromise;
}

async function getProducts() {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readonly");
    const request = transaction.objectStore(STORE_NAME).getAll();

    request.onsuccess = () => {
      const products = request.result.sort((first, second) =>
        first.createdAt.localeCompare(second.createdAt) || first.id.localeCompare(second.id)
      );
      resolve(products);
    };
    request.onerror = () => reject(request.error || new Error("Could not load the product listings."));
    transaction.onabort = () => reject(transaction.error || new Error("Could not load the product listings."));
  });
}

async function saveProduct(product) {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).add(product);
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error || new Error("Could not save your listing."));
    transaction.onabort = () => reject(transaction.error || new Error("Could not save your listing."));
  });
}

function appendText(parent, tagName, className, text) {
  const element = document.createElement(tagName);
  element.className = className;
  element.textContent = text;
  parent.append(element);
  return element;
}

function makeProductCard(product) {
  const card = document.createElement("article");
  card.className = "product-card";

  const imageWrap = document.createElement("div");
  imageWrap.className = "product-image-wrap";
  const image = document.createElement("img");
  image.className = "product-image";
  image.src = URL.createObjectURL(product.image);
  productImageUrls.add(image.src);
  image.alt = product.name;
  image.loading = "lazy";
  image.addEventListener("error", () => {
    URL.revokeObjectURL(image.src);
    productImageUrls.delete(image.src);
    image.removeAttribute("src");
    image.alt = `Image unavailable for ${product.name}`;
    imageWrap.classList.add("image-unavailable");
  }, { once: true });
  imageWrap.append(image);
  appendText(imageWrap, "span", "product-image-label", "Community find");
  card.append(imageWrap);

  const info = document.createElement("div");
  info.className = "product-info";
  const topLine = document.createElement("div");
  topLine.className = "product-topline";
  appendText(topLine, "h3", "product-name", product.name);
  appendText(topLine, "p", "product-price", currency.format(product.price));
  info.append(topLine);

  appendText(info, "p", "product-description", product.description);

  const meta = document.createElement("div");
  meta.className = "product-meta";
  const quantity = product.quantity === 1 ? "1 available" : `${product.quantity} available`;
  appendText(meta, "span", "product-quantity", quantity);
  appendText(meta, "span", "", `Listed ${new Date(product.createdAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })}`);
  info.append(meta);

  const seller = document.createElement("div");
  seller.className = "product-seller";
  appendText(seller, "span", "product-seller-name", `By ${product.sellerName}`);
  const contactLinks = document.createElement("div");
  contactLinks.className = "product-contact-links";
  if (product.sellerEmail) {
    const emailLink = document.createElement("a");
    emailLink.href = `mailto:${product.sellerEmail}`;
    emailLink.textContent = "Email seller ↗";
    contactLinks.append(emailLink);
  }
  if (product.sellerPhone) {
    const phoneDigits = product.sellerPhone.replace(/\D/g, "");
    if (phoneDigits) {
      const phoneLink = document.createElement("a");
      phoneLink.href = `tel:${product.sellerPhone.trim().startsWith("+") ? "+" : ""}${phoneDigits}`;
      phoneLink.textContent = "Call seller";
      contactLinks.append(phoneLink);
    }
  }
  seller.append(contactLinks);
  info.append(seller);

  card.append(info);
  return card;
}

function renderProducts(nextProducts, requestedPage = currentPage) {
  products = nextProducts;
  productImageUrls.forEach((url) => URL.revokeObjectURL(url));
  productImageUrls.clear();
  productList.replaceChildren();
  listingCount.textContent = products.length === 1 ? "1 item" : `${products.length} items`;
  emptyState.hidden = products.length !== 0;
  if (products.length === 0) {
    currentPage = 1;
    pagination.hidden = true;
    productList.append(emptyState);
    return;
  }

  const pageCount = Math.ceil(products.length / PRODUCTS_PER_PAGE);
  currentPage = Math.min(Math.max(1, requestedPage), pageCount);
  const start = (currentPage - 1) * PRODUCTS_PER_PAGE;
  products
    .slice(start, start + PRODUCTS_PER_PAGE)
    .forEach((product) => productList.append(makeProductCard(product)));
  pagination.hidden = pageCount <= 1;
  previousPageButton.disabled = currentPage === 1;
  nextPageButton.disabled = currentPage === pageCount;
  pageStatus.textContent = `Page ${currentPage} of ${pageCount}`;
}

function showMessage(message) {
  formMessage.textContent = message;
}

function validateSellerContact() {
  const hasEmail = sellerEmailInput.value.trim() !== "";
  const phoneDigits = sellerPhoneInput.value.replace(/\D/g, "");
  const hasPhone = phoneDigits.length > 0;
  const missingContactMessage = "Add a phone number or email address so buyers can contact you.";

  sellerEmailInput.setCustomValidity(!hasEmail && !hasPhone ? missingContactMessage : "");
  sellerPhoneInput.setCustomValidity(
    sellerPhoneInput.value.trim() && phoneDigits.length < 7
      ? "Enter a phone number with at least 7 digits."
      : !hasEmail && !hasPhone
        ? missingContactMessage
        : ""
  );
}

sellerEmailInput.addEventListener("input", validateSellerContact);
sellerPhoneInput.addEventListener("input", validateSellerContact);
validateSellerContact();

previousPageButton.addEventListener("click", () => {
  renderProducts(products, currentPage - 1);
});

nextPageButton.addEventListener("click", () => {
  renderProducts(products, currentPage + 1);
});

imageInput.addEventListener("change", () => {
  const image = imageInput.files[0];
  imageLabel.textContent = image ? image.name : "Choose one product photo";
  if (previewUrl) {
    URL.revokeObjectURL(previewUrl);
    previewUrl = undefined;
  }

  if (!image) {
    imagePreview.hidden = true;
    imagePreview.removeAttribute("src");
    return;
  }

  if (!ALLOWED_IMAGE_TYPES.has(image.type) || image.size > MAX_IMAGE_SIZE) {
    imagePreview.hidden = true;
    imagePreview.removeAttribute("src");
    showMessage("Choose a JPG, PNG, GIF or WebP image smaller than 5 MB.");
    imageInput.value = "";
    imageLabel.textContent = "Choose one product photo";
    return;
  }

  previewUrl = URL.createObjectURL(image);
  imagePreview.src = previewUrl;
  imagePreview.hidden = false;
  showMessage("");
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  showMessage("");
  validateSellerContact();
  if (!form.reportValidity()) {
    return;
  }

  const formData = new FormData(form);
  const image = formData.get("image");
  if (!(image instanceof File) || image.size === 0) {
    showMessage("Choose one photo for your product.");
    imageInput.focus();
    return;
  }

  if (!ALLOWED_IMAGE_TYPES.has(image.type) || image.size > MAX_IMAGE_SIZE) {
    showMessage("Choose a JPG, PNG, GIF or WebP image smaller than 5 MB.");
    imageInput.focus();
    return;
  }

  submitButton.disabled = true;
  submitLabel.textContent = "Publishing…";

  const product = {
    id: crypto.randomUUID(),
    name: String(formData.get("name")).trim(),
    price: Number(formData.get("price")),
    quantity: Number(formData.get("quantity")),
    description: String(formData.get("description")).trim(),
    image,
    sellerName: String(formData.get("sellerName")).trim(),
    sellerEmail: String(formData.get("sellerEmail")).trim(),
    sellerPhone: String(formData.get("sellerPhone")).trim(),
    createdAt: new Date().toISOString(),
  };

  try {
    await saveProduct(product);
    const savedProducts = await getProducts();
    renderProducts(savedProducts, Math.ceil(savedProducts.length / PRODUCTS_PER_PAGE));
    form.reset();
    imageLabel.textContent = "Choose one product photo";
    imagePreview.hidden = true;
    imagePreview.removeAttribute("src");
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      previewUrl = undefined;
    }
    showMessage("Your listing has been added below the existing listings.");
    document.querySelector("#listings").scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    showMessage(error instanceof Error ? error.message : "Could not save your listing. Please try again.");
  } finally {
    submitButton.disabled = false;
    submitLabel.textContent = "Publish my listing";
  }
});

getProducts()
  .then(renderProducts)
  .catch((error) => {
    emptyState.hidden = true;
    productList.replaceChildren();
    showMessage(error instanceof Error ? error.message : "Could not load the product listings.");
  });
