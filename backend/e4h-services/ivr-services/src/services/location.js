function locationFromPostalResponse(data) {
    const result = Array.isArray(data) ? data[0] : null;
    const postOffice = result?.Status === 'Success' ? result.PostOffice?.[0] : null;
    if (!postOffice) return null;

    return {
        country: postOffice.Country,
        state: postOffice.State,
        district: postOffice.District,
    };
}

async function findByPincode(pincode) {
    const response = await fetch(`https://api.postalpincode.in/pincode/${pincode}`);
    if (!response.ok) throw new Error(`Postal PIN API failed (${response.status})`);

    const raw = await response.json();
    const location = locationFromPostalResponse(raw);
    if (!location) throw new Error(`No location found for PIN ${pincode}`);
    return { ...location, raw };
}

module.exports = { findByPincode, locationFromPostalResponse };
