async function uploadCloudinaryImage(file, category, businessId) {
  if (!file) throw new Error("Please select an image.");
  const getSignature = firebase.functions().httpsCallable("createCloudinaryUploadSignature");
  const signed = (await getSignature({
    category,
    businessId: businessId || "",
    contentType: file.type,
    size: file.size
  })).data;
  if (file.size > signed.maxBytes) throw new Error("Image exceeds the 10 MB limit.");
  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(signed.cloudName)}/${signed.resourceType}/upload`;
  const formData = new FormData();
  formData.append("file", file);
  formData.append("api_key", signed.apiKey);
  formData.append("folder", signed.folder);
  formData.append("public_id", signed.publicId);
  formData.append("timestamp", String(signed.timestamp));
  formData.append("signature", signed.signature);
  const response = await fetch(endpoint, { method: "POST", body: formData });
  const result = await response.json();
  if (!response.ok || !result.secure_url || result.public_id !== signed.publicId) {
    throw new Error("Image upload failed.");
  }
  return { secureUrl: result.secure_url, publicId: result.public_id, resourceType: result.resource_type || signed.resourceType };
}
