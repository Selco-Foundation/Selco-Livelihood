// Asset/issue names come from Setu4Livelihood in English; pieces marked `translatable`
// get translated into the call's language before TTS (see src/services/sarvam.js).
//
// Every spoken prompt is built as an array of "pieces" ({ key, text }), always
// synthesized via TTS (see src/services/speech.js).

const { slugify } = require('./services/audio');

const GENERIC_ERROR_PROMPT =
    "Sorry, we couldn't process your request. Please try again later.";
const TICKET_FAILED_PROMPT =
    "Sorry, we couldn't register your issue just now. Please try again in a little while.";

const STRINGS = {
    en: {
        noAssets:
            "We're sorry, we couldn't find any assets linked to your account. Please contact the concerned team, and they will be happy to help you.",
        invalidRetryPrefix: "Sorry, that option wasn't valid. Please try again.",
        selectAsset: 'Please select your asset.',
        selectIssue: 'Please select the issue.',
        existingTicketPrefix: 'Thank you for your patience. We already have a ticket for this issue. Your ticket number is',
        existingTicketStatusPrefix: 'and its current status is',
        ticketCreatedPrefix: 'Thank you. Your issue has been registered. Your ticket number is',
        ticketCreatedSuffix: 'Please keep it with you for reference.',
        welcomeBack:
            'Welcome back. To raise an issue in English, press 1. To change language, press 2.',
    },
    kn: {
        noAssets:
            'ಕ್ಷಮಿಸಿ, ನಿಮ್ಮ ಖಾತೆಗೆ ಲಿಂಕ್ ಮಾಡಲಾದ ಯಾವುದೇ ಸಾಧನಗಳು ನಮಗೆ ಸಿಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಸಂಬಂಧಪಟ್ಟ ತಂಡವನ್ನು ಸಂಪರ್ಕಿಸಿ. ಅವರು ನಿಮಗೆ ಸಹಾಯ ಮಾಡಲು ಸಂತೋಷಪಡುತ್ತಾರೆ.',
        invalidRetryPrefix: 'ಕ್ಷಮಿಸಿ, ಆ ಆಯ್ಕೆ ಸರಿಯಾಗಿರಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
        selectAsset: 'ದಯವಿಟ್ಟು ನಿಮ್ಮ ಸಾಧನವನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
        selectIssue: 'ದಯವಿಟ್ಟು ಸಮಸ್ಯೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
        existingTicketPrefix: 'ನಿಮ್ಮ ತಾಳ್ಮೆಗೆ ಧನ್ಯವಾದಗಳು. ಈ ಸಮಸ್ಯೆಗೆ ಈಗಾಗಲೇ ನಮ್ಮ ಬಳಿ ಒಂದು ಟಿಕೆಟ್ ಇದೆ. ನಿಮ್ಮ ಟಿಕೆಟ್ ಸಂಖ್ಯೆ',
        existingTicketStatusPrefix: 'ಅದರ ಪ್ರಸ್ತುತ ಸ್ಥಿತಿ',
        ticketCreatedPrefix: 'ಧನ್ಯವಾದಗಳು. ನಿಮ್ಮ ಸಮಸ್ಯೆಯನ್ನು ನೋಂದಾಯಿಸಲಾಗಿದೆ. ನಿಮ್ಮ ಟಿಕೆಟ್ ಸಂಖ್ಯೆ',
        ticketCreatedSuffix: 'ದಯವಿಟ್ಟು ಉಲ್ಲೇಖಕ್ಕಾಗಿ ಇದನ್ನು ನಿಮ್ಮ ಬಳಿ ಇಟ್ಟುಕೊಳ್ಳಿ.',
        welcomeBack:
            'ಮತ್ತೆ ಸ್ವಾಗತ. ಕನ್ನಡದಲ್ಲಿ ಸಮಸ್ಯೆ ದಾಖಲಿಸಲು ಒಂದು ಒತ್ತಿ. ಭಾಷೆ ಬದಲಾಯಿಸಲು ಎರಡು ಒತ್ತಿ.',
    },
    hi: {
        noAssets: 'हमें खेद है, आपके खाते से जुड़ी कोई भी संपत्ति हमें नहीं मिली। कृपया संबंधित टीम से संपर्क करें, उन्हें आपकी मदद करके खुशी होगी।',
        invalidRetryPrefix: 'क्षमा करें, वह विकल्प मान्य नहीं था। कृपया दोबारा प्रयास करें।',
        selectAsset: 'कृपया अपनी संपत्ति चुनें।',
        selectIssue: 'कृपया समस्या चुनें।',
        existingTicketPrefix: 'आपके धैर्य के लिए धन्यवाद। इस समस्या के लिए हमारे पास पहले से एक टिकट है। आपका टिकट नंबर',
        existingTicketStatusPrefix: 'और इसकी वर्तमान स्थिति है',
        ticketCreatedPrefix: 'धन्यवाद। आपकी समस्या दर्ज कर ली गई है। आपका टिकट नंबर',
        ticketCreatedSuffix: 'कृपया इसे संदर्भ के लिए अपने पास रखें।',
        welcomeBack:
            'वापसी पर स्वागत है। हिंदी में समस्या दर्ज करने के लिए एक दबाएँ। भाषा बदलने के लिए दो दबाएँ।',
    },
    mr: {
        noAssets:
            'क्षमस्व, तुमच्या खात्याशी जोडलेली कोणतीही मालमत्ता आम्हाला सापडली नाही. कृपया संबंधित टीमशी संपर्क साधा; त्यांना तुमची मदत करण्यात आनंद होईल.',
        invalidRetryPrefix: 'माफ करा, तो पर्याय वैध नव्हता. कृपया पुन्हा प्रयत्न करा.',
        selectAsset: 'कृपया तुमची मालमत्ता निवडा.',
        selectIssue: 'कृपया समस्या निवडा.',
        existingTicketPrefix: 'तुमच्या संयमाबद्दल धन्यवाद. या समस्येसाठी आमच्याकडे आधीच एक तिकीट आहे. तुमचा तिकीट क्रमांक',
        existingTicketStatusPrefix: 'आणि त्याची सध्याची स्थिती',
        ticketCreatedPrefix: 'धन्यवाद. तुमची समस्या नोंदवली आहे. तुमचा तिकीट क्रमांक',
        ticketCreatedSuffix: 'कृपया संदर्भासाठी ते तुमच्याकडे ठेवा.',
        welcomeBack:
            'पुन्हा स्वागत आहे. मराठीत समस्या नोंदवण्यासाठी एक दाबा. भाषा बदलण्यासाठी दोन दाबा.',
    },
    or: {
        noAssets:
            'ଦୁଃଖିତ, ଆପଣଙ୍କ ଖାତା ସହିତ ଲିଙ୍କ୍ ହୋଇଥିବା କୌଣସି ସମ୍ପତ୍ତି ମିଳିଲା ନାହିଁ। ଦୟାକରି ସମ୍ବନ୍ଧିତ ଦଳ ସହିତ ଯୋଗାଯୋଗ କରନ୍ତୁ; ସେମାନେ ଆପଣଙ୍କୁ ସାହାଯ୍ୟ କରି ଖୁସି ହେବେ।',
        invalidRetryPrefix: 'ଦୁଃଖିତ, ସେହି ବିକଳ୍ପଟି ବୈଧ ନଥିଲା। ଦୟାକରି ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।',
        selectAsset: 'ଦୟାକରି ଆପଣଙ୍କ ସମ୍ପତ୍ତି ବାଛନ୍ତୁ।',
        selectIssue: 'ଦୟାକରି ସମସ୍ୟା ବାଛନ୍ତୁ।',
        existingTicketPrefix: 'ଆପଣଙ୍କ ଧୈର୍ଯ୍ୟ ପାଇଁ ଧନ୍ୟବାଦ। ଏହି ସମସ୍ୟା ପାଇଁ ଆମ ପାଖରେ ପୂର୍ବରୁ ଏକ ଟିକେଟ୍ ଅଛି। ଆପଣଙ୍କ ଟିକେଟ୍ ନମ୍ବର',
        existingTicketStatusPrefix: 'ଏହାର ବର୍ତ୍ତମାନ ସ୍ଥିତି',
        ticketCreatedPrefix: 'ଧନ୍ୟବାଦ। ଆପଣଙ୍କ ସମସ୍ୟା ପଞ୍ଜୀକୃତ ହୋଇଛି। ଆପଣଙ୍କ ଟିକେଟ୍ ନମ୍ବର',
        ticketCreatedSuffix: 'ଦୟାକରି ସନ୍ଦର୍ଭ ପାଇଁ ଏହାକୁ ନିଜ ପାଖରେ ରଖନ୍ତୁ।',
        welcomeBack:
            'ପୁଣି ସ୍ୱାଗତ। ଓଡ଼ିଆରେ ସମସ୍ୟା ଦାଖଲ କରିବାକୁ ଏକ ଦବାନ୍ତୁ। ଭାଷା ପରିବର୍ତ୍ତନ କରିବାକୁ ଦୁଇ ଦବାନ୍ତୁ।',
    },
    // Assamese isn't supported by Sarvam yet, so this is spoken via ElevenLabs, not
    // verified to sound correct until that's tested, unlike the Sarvam-backed languages.
    as: {
        noAssets:
            "দুঃখিত, আপোনাৰ একাউণ্টৰ সৈতে সংযুক্ত কোনো সম্পত্তি আমি বিচাৰি নাপালোঁ। অনুগ্ৰহ কৰি সম্পৰ্কীয় দলৰ সৈতে যোগাযোগ কৰক; তেওঁলোকে আপোনাক সহায় কৰি সুখী হ'ব।",
        invalidRetryPrefix: 'দুঃখিত, সেই বিকল্পটো বৈধ নাছিল। অনুগ্ৰহ কৰি পুনৰ চেষ্টা কৰক।',
        selectAsset: 'অনুগ্ৰহ কৰি আপোনাৰ সম্পত্তি বাছক।',
        selectIssue: 'অনুগ্ৰহ কৰি সমস্যাটো বাছক।',
        existingTicketPrefix: 'আপোনাৰ ধৈৰ্যৰ বাবে ধন্যবাদ। এই সমস্যাৰ বাবে আমাৰ ওচৰত ইতিমধ্যে এটা টিকট আছে। আপোনাৰ টিকট নম্বৰ',
        existingTicketStatusPrefix: 'আৰু ইয়াৰ বৰ্তমান অৱস্থা',
        ticketCreatedPrefix: 'ধন্যবাদ। আপোনাৰ সমস্যা পঞ্জীয়ন কৰা হৈছে। আপোনাৰ টিকট নম্বৰ',
        ticketCreatedSuffix: 'অনুগ্ৰহ কৰি উল্লেখৰ বাবে এইটো আপোনাৰ ওচৰত ৰাখক।',
        welcomeBack:
            'পুনৰ স্বাগতম। অসমীয়াত সমস্যা দাখিল কৰিবলৈ এক টিপক। ভাষা সলনি কৰিবলৈ দুই টিপক।',
    },
};

const FIXED_STRINGS = {
    en: {
        repeatOptions: 'To hear this again, press 9.',
        noInputRetry: "We didn't receive any input. Please try again.",
        goodbyeNoInput: "Sorry, we didn't get a response. Please call again later. Thank you for calling Selco Foundation.",
        selcoKnowledge: 'Do you know Selco Foundation? Press 1 for yes, 2 for no.',
        registeredNumber: 'Please enter your ten-digit registered mobile number.',
        invalidMobileNumber: 'Sorry, the number must be ten digits. Please try again.',
        mobileVerificationFailed: 'Thank you. Our team will call you back soon. Goodbye.',
        pincode: 'Please enter your six-digit PIN code.',
        invalidPincode: 'Sorry, the PIN code must be six digits. Please try again.',
        pincodeNotFound: "Sorry, we couldn't find a location for this PIN code.",
        locationState: 'Your state is',
        locationDistrict: 'and your district is',
        recordConcern: 'After the beep, please tell us your name, asset, and your concern.',
        incompleteConcern: 'We could not identify your name, asset, and concern. Please provide all three after the beep.',
        callbackConfirmation: 'Thank you. The team will get back to you soon.',
        existingRequest: 'We have noted your query, and our team will contact you soon. To raise another query, press 1. Otherwise, press 2.',
        goodbye: 'Thank you for calling Selco Foundation. Goodbye.',
        genericError: GENERIC_ERROR_PROMPT,
        teamFollowup: 'Our team is working on it and will look into it soon. Thank you.',
        ticketFailed: TICKET_FAILED_PROMPT,
    },
    kn: {
        repeatOptions: 'ಇದನ್ನು ಮತ್ತೆ ಕೇಳಲು ಒಂಬತ್ತು ಒತ್ತಿ.',
        noInputRetry: 'ಯಾವುದೇ ಇನ್‌ಪುಟ್ ಸಿಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
        goodbyeNoInput: 'ಕ್ಷಮಿಸಿ, ನಮಗೆ ಯಾವುದೇ ಪ್ರತಿಕ್ರಿಯೆ ಸಿಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ನಂತರ ಮತ್ತೆ ಕರೆ ಮಾಡಿ. ಸೆಲ್ಕೊ ಫೌಂಡೇಶನ್‌ಗೆ ಕರೆ ಮಾಡಿದ್ದಕ್ಕಾಗಿ ಧನ್ಯವಾದಗಳು.',
        selcoKnowledge: 'ನಿಮಗೆ ಸೆಲ್ಕೊ ಫೌಂಡೇಶನ್ ಬಗ್ಗೆ ಗೊತ್ತಿದೆಯೇ? ಹೌದು ಎಂದರೆ ಒಂದು ಒತ್ತಿ. ಇಲ್ಲ ಎಂದರೆ ಎರಡು ಒತ್ತಿ.',
        registeredNumber: 'ದಯವಿಟ್ಟು ನಿಮ್ಮ ಹತ್ತು ಅಂಕಿಯ ನೋಂದಾಯಿತ ಮೊಬೈಲ್ ಸಂಖ್ಯೆಯನ್ನು ನಮೂದಿಸಿ.',
        invalidMobileNumber: 'ಕ್ಷಮಿಸಿ, ಸಂಖ್ಯೆ ಹತ್ತು ಅಂಕಿಗಳದ್ದಾಗಿರಬೇಕು. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
        mobileVerificationFailed: 'ಧನ್ಯವಾದಗಳು. ನಮ್ಮ ತಂಡವು ಶೀಘ್ರದಲ್ಲೇ ನಿಮ್ಮನ್ನು ಸಂಪರ್ಕಿಸುತ್ತದೆ. ವಿದಾಯ.',
        pincode: 'ದಯವಿಟ್ಟು ನಿಮ್ಮ ಆರು ಅಂಕಿಯ ಪಿನ್ ಕೋಡ್ ನಮೂದಿಸಿ.',
        invalidPincode: 'ಕ್ಷಮಿಸಿ, ಪಿನ್ ಕೋಡ್ ಆರು ಅಂಕಿಗಳದ್ದಾಗಿರಬೇಕು. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
        pincodeNotFound: 'ಕ್ಷಮಿಸಿ, ಈ ಪಿನ್ ಕೋಡ್‌ಗೆ ಸ್ಥಳವನ್ನು ಕಂಡುಹಿಡಿಯಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.',
        locationState: 'ನಿಮ್ಮ ರಾಜ್ಯ',
        locationDistrict: 'ಮತ್ತು ನಿಮ್ಮ ಜಿಲ್ಲೆ',
        recordConcern: 'ಬೀಪ್ ನಂತರ, ದಯವಿಟ್ಟು ನಿಮ್ಮ ಹೆಸರು, ಸಾಧನ ಮತ್ತು ಸಮಸ್ಯೆಯನ್ನು ತಿಳಿಸಿ.',
        incompleteConcern: 'ನಿಮ್ಮ ಹೆಸರು, ಸಾಧನ ಮತ್ತು ಸಮಸ್ಯೆಯನ್ನು ಗುರುತಿಸಲು ನಮಗೆ ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಬೀಪ್ ಶಬ್ದದ ನಂತರ ದಯವಿಟ್ಟು ಮೂರನ್ನೂ ತಿಳಿಸಿ.',
        callbackConfirmation: 'ಧನ್ಯವಾದಗಳು. ನಮ್ಮ ತಂಡವು ಶೀಘ್ರದಲ್ಲೇ ನಿಮ್ಮನ್ನು ಸಂಪರ್ಕಿಸುತ್ತದೆ.',
        existingRequest: 'ನಿಮ್ಮ ಪ್ರಶ್ನೆಯನ್ನು ನಾವು ಗಮನಿಸಿದ್ದೇವೆ. ನಮ್ಮ ತಂಡವು ಶೀಘ್ರದಲ್ಲೇ ನಿಮ್ಮನ್ನು ಸಂಪರ್ಕಿಸುತ್ತದೆ. ಮತ್ತೊಂದು ಪ್ರಶ್ನೆಯನ್ನು ಕೇಳಲು ಒಂದು ಒತ್ತಿ. ಇಲ್ಲದಿದ್ದರೆ ಎರಡು ಒತ್ತಿ.',
        goodbye: 'ಸೆಲ್ಕೊ ಫೌಂಡೇಶನ್‌ಗೆ ಕರೆ ಮಾಡಿದ್ದಕ್ಕಾಗಿ ಧನ್ಯವಾದಗಳು. ವಿದಾಯ.',
        genericError: 'ಕ್ಷಮಿಸಿ, ನಿಮ್ಮ ವಿನಂತಿಯನ್ನು ಪ್ರಕ್ರಿಯೆಗೊಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
        teamFollowup: 'ನಮ್ಮ ತಂಡವು ಅದರ ಮೇಲೆ ಕೆಲಸ ಮಾಡುತ್ತಿದೆ ಮತ್ತು ಶೀಘ್ರದಲ್ಲೇ ಪರಿಶೀಲಿಸುತ್ತದೆ. ಧನ್ಯವಾದಗಳು.',
        ticketFailed: 'ಕ್ಷಮಿಸಿ, ನಾವು ನಿಮ್ಮ ಸಮಸ್ಯೆಯನ್ನು ಈಗ ನೋಂದಾಯಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
    },
    as: {
        repeatOptions: 'এইটো পুনৰ শুনিবলৈ ন টিপক।',
        noInputRetry: 'আমি কোনো ইনপুট পোৱা নাই। অনুগ্ৰহ কৰি পুনৰ চেষ্টা কৰক।',
        goodbyeNoInput: 'দুঃখিত, আমি কোনো উত্তৰ নাপালোঁ। অনুগ্ৰহ কৰি পিছত পুনৰ ফোন কৰক। ছেলকো ফাউণ্ডেচনলৈ ফোন কৰাৰ বাবে ধন্যবাদ।',
        selcoKnowledge: 'আপুনি ছেলকো ফাউণ্ডেচনৰ বিষয়ে জানেনে? হয়ৰ বাবে এক টিপক, নহয়ৰ বাবে দুই টিপক।',
        registeredNumber: 'অনুগ্ৰহ কৰি আপোনাৰ দহ অংকৰ পঞ্জীয়নভুক্ত মোবাইল নম্বৰ দিয়ক।',
        invalidMobileNumber: 'দুঃখিত, নম্বৰটো দহ অংকৰ হ’ব লাগিব। অনুগ্ৰহ কৰি পুনৰ চেষ্টা কৰক।',
        mobileVerificationFailed: 'ধন্যবাদ। আমাৰ দলে শীঘ্ৰেই আপোনাক ফোন কৰিব। বিদায়।',
        pincode: 'অনুগ্ৰহ কৰি আপোনাৰ ছয় অংকৰ পিন কোড দিয়ক।',
        invalidPincode: 'দুঃখিত, পিন কোডটো ছয় অংকৰ হ’ব লাগিব। অনুগ্ৰহ কৰি পুনৰ চেষ্টা কৰক।',
        pincodeNotFound: 'দুঃখিত, এই পিন কোডৰ বাবে কোনো স্থান বিচাৰি নাপালোঁ।',
        locationState: 'আপোনাৰ ৰাজ্য',
        locationDistrict: 'আৰু আপোনাৰ জিলা',
        recordConcern: 'বীপৰ পিছত, অনুগ্ৰহ কৰি আপোনাৰ নাম, সম্পত্তি আৰু আপোনাৰ সমস্যাৰ বিষয়ে কওক।',
        incompleteConcern: 'আমি আপোনাৰ নাম, সঁজুলি আৰু সমস্যা চিনাক্ত কৰিব নোৱাৰিলোঁ। অনুগ্ৰহ কৰি বিপৰ পিছত তিনিওটা কওক।',
        callbackConfirmation: 'ধন্যবাদ। আমাৰ দলে শীঘ্ৰেই আপোনাৰ সৈতে যোগাযোগ কৰিব।',
        existingRequest: 'আমি আপোনাৰ প্ৰশ্নটো লক্ষ্য কৰিছোঁ, আৰু আমাৰ দলে শীঘ্ৰেই আপোনাৰ সৈতে যোগাযোগ কৰিব। আন এটা প্ৰশ্ন সুধিবলৈ এক টিপক। অন্যথা দুই টিপক।',
        goodbye: 'ছেলকো ফাউণ্ডেচনলৈ ফোন কৰাৰ বাবে ধন্যবাদ। বিদায়।',
        genericError: 'দুঃখিত, আপোনাৰ অনুৰোধ প্ৰক্ৰিয়া কৰিব পৰা নগ’ল। অনুগ্ৰহ কৰি পিছত পুনৰ চেষ্টা কৰক।',
        teamFollowup: 'আমাৰ দলে বিষয়টো পৰীক্ষা কৰিব আৰু শীঘ্ৰেই চাব। ধন্যবাদ।',
        ticketFailed: 'দুঃখিত, আমি এতিয়া আপোনাৰ সমস্যা পঞ্জীয়ন কৰিব নোৱাৰিলোঁ। অনুগ্ৰহ কৰি অলপ পিছত পুনৰ চেষ্টা কৰক।',
    },
    hi: {
        repeatOptions: 'इन विकल्पों को दोबारा सुनने के लिए नौ दबाएँ।',
        noInputRetry: 'हमें कोई इनपुट नहीं मिला। कृपया दोबारा प्रयास करें।',
        goodbyeNoInput: 'क्षमा करें, हमें कोई जवाब नहीं मिला। कृपया बाद में फिर कॉल करें। सेल्को फाउंडेशन को कॉल करने के लिए धन्यवाद।',
        selcoKnowledge: 'क्या आप सेल्को फाउंडेशन को जानते हैं? हाँ के लिए एक दबाएँ, नहीं के लिए दो दबाएँ।',
        registeredNumber: 'कृपया अपना दस अंकों का पंजीकृत मोबाइल नंबर दर्ज करें।',
        invalidMobileNumber: 'क्षमा करें, नंबर दस अंकों का होना चाहिए। कृपया दोबारा प्रयास करें।',
        mobileVerificationFailed: 'धन्यवाद। हमारी टीम जल्द ही आपको कॉल करेगी। अलविदा।',
        pincode: 'कृपया अपना छह अंकों का पिन कोड दर्ज करें।',
        invalidPincode: 'क्षमा करें, पिन कोड छह अंकों का होना चाहिए। कृपया दोबारा प्रयास करें।',
        pincodeNotFound: 'क्षमा करें, हमें इस पिन कोड के लिए कोई स्थान नहीं मिला।',
        locationState: 'आपका राज्य है',
        locationDistrict: 'और आपका जिला है',
        recordConcern: 'बीप के बाद, कृपया अपना नाम, संपत्ति और अपनी समस्या बताएँ।',
        incompleteConcern: 'हम आपका नाम, उपकरण और समस्या पहचान नहीं पाए। कृपया बीप के बाद तीनों बताएँ।',
        callbackConfirmation: 'धन्यवाद। हमारी टीम जल्द ही आपसे संपर्क करेगी।',
        existingRequest: 'हमने आपकी बात नोट कर ली है और हमारी टीम जल्द ही आपसे संपर्क करेगी। एक और सवाल पूछने के लिए एक दबाएँ। अन्यथा दो दबाएँ।',
        goodbye: 'सेल्को फाउंडेशन को कॉल करने के लिए धन्यवाद। अलविदा।',
        genericError: 'क्षमा करें, हम आपके अनुरोध को पूरा नहीं कर पाए। कृपया बाद में दोबारा प्रयास करें।',
        teamFollowup: 'हमारी टीम इस पर काम कर रही है और जल्द ही इसकी जाँच करेगी। धन्यवाद।',
        ticketFailed: 'क्षमा करें, हम अभी आपकी समस्या दर्ज नहीं कर पाए। कृपया थोड़ी देर बाद दोबारा प्रयास करें।',
    },
    or: {
        repeatOptions: 'ଏହି ବିକଳ୍ପଗୁଡ଼ିକୁ ପୁଣି ଶୁଣିବା ପାଇଁ ନଅ ଦବାନ୍ତୁ।',
        noInputRetry: 'ଆମେ କୌଣସି ଇନପୁଟ ପାଇଲୁ ନାହିଁ। ଦୟାକରି ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।',
        goodbyeNoInput: 'ଦୁଃଖିତ, ଆମେ କୌଣସି ଉତ୍ତର ପାଇଲୁ ନାହିଁ। ଦୟାକରି ପରେ ପୁଣି ଫୋନ୍ କରନ୍ତୁ। ସେଲ୍କୋ ଫାଉଣ୍ଡେସନକୁ କଲ୍ କରିଥିବାରୁ ଧନ୍ୟବାଦ।',
        selcoKnowledge: 'ଆପଣ ସେଲ୍କୋ ଫାଉଣ୍ଡେସନ ବିଷୟରେ ଜାଣନ୍ତି କି? ହଁ ପାଇଁ ଏକ ଦବାନ୍ତୁ, ନା ପାଇଁ ଦୁଇ ଦବାନ୍ତୁ।',
        registeredNumber: 'ଦୟାକରି ଆପଣଙ୍କ ଦଶ ଅଙ୍କର ପଞ୍ଜୀକୃତ ମୋବାଇଲ ନମ୍ବର ଦିଅନ୍ତୁ।',
        invalidMobileNumber: 'ଦୁଃଖିତ, ନମ୍ବରଟି ଦଶ ଅଙ୍କର ହେବା ଆବଶ୍ୟକ। ଦୟାକରି ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।',
        mobileVerificationFailed: 'ଧନ୍ୟବାଦ। ଆମ ଦଳ ଶୀଘ୍ର ଆପଣଙ୍କୁ ଫୋନ୍ କରିବ। ବିଦାୟ।',
        pincode: 'ଦୟାକରି ଆପଣଙ୍କ ଛଅ ଅଙ୍କର ପିନ କୋଡ୍ ଦିଅନ୍ତୁ।',
        invalidPincode: 'ଦୁଃଖିତ, ପିନ୍ କୋଡ୍ ଛଅ ଅଙ୍କର ହେବା ଆବଶ୍ୟକ। ଦୟାକରି ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।',
        pincodeNotFound: 'ଦୁଃଖିତ, ଏହି ପିନ୍ କୋଡ୍ ପାଇଁ କୌଣସି ସ୍ଥାନ ମିଳିଲା ନାହିଁ।',
        locationState: 'ଆପଣଙ୍କ ରାଜ୍ୟ',
        locationDistrict: 'ଏବଂ ଆପଣଙ୍କ ଜିଲ୍ଲା',
        recordConcern: 'ବିପ୍ ପରେ, ଦୟାକରି ଆପଣଙ୍କ ନାମ, ସମ୍ପତ୍ତି ଏବଂ ଆପଣଙ୍କ ସମସ୍ୟା କୁହନ୍ତୁ।',
        incompleteConcern: 'ଆମେ ଆପଣଙ୍କ ନାମ, ଉପକରଣ ଏବଂ ସମସ୍ୟା ଚିହ୍ନଟ କରିପାରିଲୁ ନାହିଁ। ଦୟାକରି ବିପ୍ ପରେ ତିନୋଟିଯାକ କୁହନ୍ତୁ।',
        callbackConfirmation: 'ଧନ୍ୟବାଦ। ଆମ ଦଳ ଶୀଘ୍ର ଆପଣଙ୍କ ସହ ଯୋଗାଯୋଗ କରିବ।',
        existingRequest: 'ଆମେ ଆପଣଙ୍କ ପ୍ରଶ୍ନକୁ ଧ୍ୟାନରେ ରଖିଛୁ ଏବଂ ଆମ ଦଳ ଶୀଘ୍ର ଆପଣଙ୍କ ସହ ଯୋଗାଯୋଗ କରିବ। ଆଉ ଏକ ପ୍ରଶ୍ନ ପଚାରିବାକୁ ଏକ ଦବାନ୍ତୁ। ନଚେତ୍ ଦୁଇ ଦବାନ୍ତୁ।',
        goodbye: 'ସେଲ୍କୋ ଫାଉଣ୍ଡେସନକୁ କଲ୍ କରିଥିବାରୁ ଧନ୍ୟବାଦ। ବିଦାୟ।',
        genericError: 'ଦୁଃଖିତ, ଆମେ ଆପଣଙ୍କ ଅନୁରୋଧ ପ୍ରକ୍ରିୟା କରିପାରିଲୁ ନାହିଁ। ଦୟାକରି ପରେ ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।',
        teamFollowup: 'ଆମ ଦଳ ଏହା ଉପରେ କାମ କରୁଛି ଏବଂ ଶୀଘ୍ର ଏହାକୁ ଯାଞ୍ଚ କରିବ। ଧନ୍ୟବାଦ।',
        ticketFailed: 'ଦୁଃଖିତ, ଆମେ ଏବେ ଆପଣଙ୍କ ସମସ୍ୟା ପଞ୍ଜୀକରଣ କରିପାରିଲୁ ନାହିଁ। ଦୟାକରି କିଛି ସମୟ ପରେ ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ.',
    },
    mr: {
        repeatOptions: 'हे पर्याय पुन्हा ऐकण्यासाठी नऊ दाबा.',
        noInputRetry: 'आम्हाला कोणताही इनपुट मिळाला नाही. कृपया पुन्हा प्रयत्न करा.',
        goodbyeNoInput: 'माफ करा, आम्हाला कोणताही प्रतिसाद मिळाला नाही. कृपया नंतर पुन्हा कॉल करा. सेल्को फाउंडेशनला कॉल केल्याबद्दल धन्यवाद.',
        selcoKnowledge: 'तुम्हाला सेल्को फाउंडेशनबद्दल माहिती आहे का? होयसाठी एक दाबा, नाहीसाठी दोन दाबा.',
        registeredNumber: 'कृपया तुमचा दहा अंकी नोंदणीकृत मोबाईल नंबर टाका.',
        invalidMobileNumber: 'माफ करा, नंबर दहा अंकी असणे आवश्यक आहे. कृपया पुन्हा प्रयत्न करा.',
        mobileVerificationFailed: 'धन्यवाद. आमची टीम लवकरच तुम्हाला कॉल करेल. निरोप.',
        pincode: 'कृपया तुमचा सहा अंकी पिन कोड टाका.',
        invalidPincode: 'माफ करा, पिन कोड सहा अंकी असणे आवश्यक आहे. कृपया पुन्हा प्रयत्न करा.',
        pincodeNotFound: 'माफ करा, या पिन कोडसाठी ठिकाण सापडले नाही.',
        locationState: 'तुमचे राज्य आहे',
        locationDistrict: 'आणि तुमचा जिल्हा आहे',
        recordConcern: 'बीपनंतर, कृपया तुमचे नाव, मालमत्ता आणि तुमची समस्या सांगा.',
        incompleteConcern: 'आम्हाला तुमचे नाव, उपकरण आणि समस्या ओळखता आली नाही. कृपया बीपनंतर तिन्ही सांगा.',
        callbackConfirmation: 'धन्यवाद. आमची टीम लवकरच तुमच्याशी संपर्क साधेल.',
        existingRequest: 'आम्ही तुमचा प्रश्न नोंदवला आहे आणि आमची टीम लवकरच तुमच्याशी संपर्क साधेल. आणखी एक प्रश्न विचारण्यासाठी एक दाबा. अन्यथा दोन दाबा.',
        goodbye: 'सेल्को फाउंडेशनला कॉल केल्याबद्दल धन्यवाद. निरोप.',
        genericError: 'माफ करा, आम्ही तुमच्या विनंतीवर प्रक्रिया करू शकलो नाही. कृपया नंतर पुन्हा प्रयत्न करा.',
        teamFollowup: 'आमची टीम यावर काम करत आहे आणि लवकरच याची तपासणी करेल. धन्यवाद.',
        ticketFailed: 'माफ करा, आम्ही सध्या तुमची समस्या नोंदवू शकलो नाही. कृपया थोड्या वेळाने पुन्हा प्रयत्न करा.',
    },
};

const DIGIT_WORDS = {
    en: ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'],
    kn: ['ಸೊನ್ನೆ', 'ಒಂದು', 'ಎರಡು', 'ಮೂರು', 'ನಾಲ್ಕು', 'ಐದು', 'ಆರು', 'ಏಳು', 'ಎಂಟು', 'ಒಂಬತ್ತು'],
    hi: ['शून्य', 'एक', 'दो', 'तीन', 'चार', 'पांच', 'छह', 'सात', 'आठ', 'नौ'],
    mr: ['शून्य', 'एक', 'दोन', 'तीन', 'चार', 'पाच', 'सहा', 'सात', 'आठ', 'नऊ'],
    or: ['ଶୂନ୍ୟ', 'ଏକ', 'ଦୁଇ', 'ତିନି', 'ଚାରି', 'ପାଞ୍ଚ', 'ଛଅ', 'ସାତ', 'ଆଠ', 'ନଅ'],
    as: ['শূন্য', 'এক', 'দুই', 'তিনি', 'চাৰি', 'পাঁচ', 'ছয়', 'সাত', 'আঠ', 'ন'],
};

const PRESS_TEMPLATE = {
    en: (word) => `press ${word}.`,
    kn: (word) => `${word} ಒತ್ತಿ.`,
    hi: (word) => `${word} दबाएं.`,
    mr: (word) => `${word} दाबा.`,
    or: (word) => `${word} ଦବାନ୍ତୁ.`,
    as: (word) => `${word} টিপক.`,
};

function t(language) {
    return STRINGS[language] || STRINGS.en;
}

function fixed(language) {
    return FIXED_STRINGS[language] || FIXED_STRINGS.en;
}

function digitWord(digit, language) {
    return (DIGIT_WORDS[language] || DIGIT_WORDS.en)[Number(digit)];
}

function pressPiece(n, language) {
    const word = digitWord(n, language);
    const template = PRESS_TEMPLATE[language] || PRESS_TEMPLATE.en;
    return { key: `press_${n}`, text: template(word) };
}

function repeatOptionPiece(language) {
    return {
        key: 'repeat_options',
        text: fixed(language).repeatOptions,
        pauseBefore: 1,
    };
}

function digitPiece(digit, language) {
    return { key: `digit_${digit}`, text: digitWord(digit, language) };
}

// Ticket numbers (prefix + digits) are always read out in English, irrespective of
// the call's language, per request.
function ticketCodePieces(ticketCode) {
    const code = String(ticketCode || '').replace(/^TKT/i, '');
    const spokenCode = (code.match(/[A-Za-z]+|\d+/g) || []).map((part) => {
        if (/^\d+$/.test(part)) {
            return part.split('').map((digit) => digitWord(digit, 'en')).join(' ');
        }
        return part.split('').map((character) => character.toUpperCase()).join(', ');
    }).join(', ');

    return [
        { key: null, text: spokenCode, language: 'en' },
    ];
}

// Asset/issue names come from Setu4Livelihood in English; `translatable` tells
// speech.js to translate this text into the call's language before speaking it.
function namePiece(name) {
    return { key: slugify(name), text: `For ${name},`, translatable: true };
}

// Each language segment is one single piece, one TTS call, with the digit word already
// spelled out inline, so Plivo never has to play back-to-back clips mid sentence.
function welcomeLanguagePieces() {
    const pieces = [
        { key: null, text: `Welcome to Setu for Livelihoods, by Selco Foundation. For English, press ${digitWord(1, 'en')}.`, language: 'en' },
        { key: null, text: `ಕನ್ನಡಕ್ಕಾಗಿ ${digitWord(2, 'kn')} ಅನ್ನು ಒತ್ತಿ.`, language: 'kn' },
        { key: null, text: `অসমীয়াৰ বাবে ${digitWord(3, 'as')} টিপুন।`, language: 'as' },
        { key: null, text: `हिंदी के लिए ${digitWord(4, 'hi')} दबाएँ।`, language: 'hi' },
        { key: null, text: `ଓଡ଼ିଆ ପାଇଁ ${digitWord(5, 'or')} ଦବାନ୍ତୁ।`, language: 'or' },
        { key: null, text: `मराठीसाठी ${digitWord(6, 'mr')} दाबा।`, language: 'mr' },
    ];
    return [...pieces, repeatOptionPiece('en')];
}

function selcoKnowledgePieces(language) {
    return [
        {
            key: 'selco_knowledge',
            text: fixed(language).selcoKnowledge,
        },
        repeatOptionPiece(language),
    ];
}

function registeredNumberPieces(language) {
    return [{
        key: 'registered_number',
        text: fixed(language).registeredNumber,
    }];
}

function invalidMobileNumberPieces(language) {
    return [{
        key: 'invalid_mobile_number',
        text: fixed(language).invalidMobileNumber,
    }];
}

function mobileVerificationFailedPieces(language) {
    return [{
        key: 'mobile_verification_failed',
        text: fixed(language).mobileVerificationFailed,
    }];
}

function pincodePieces(language) {
    return [{
        key: 'pincode',
        text: fixed(language).pincode,
    }];
}

function invalidPincodePieces(language) {
    return [{
        key: 'invalid_pincode',
        text: fixed(language).invalidPincode,
    }];
}

function pincodeNotFoundPieces(language) {
    return [{
        key: 'pincode_not_found',
        text: fixed(language).pincodeNotFound,
    }];
}

function locationFoundPieces(state, district, language) {
    const strings = fixed(language);
    return [
        { key: null, text: strings.locationState },
        { key: null, text: state, translatable: language !== 'en' },
        { key: null, text: strings.locationDistrict },
        { key: null, text: `${district}.`, translatable: language !== 'en' },
    ];
}

function recordConcernPieces(language) {
    return [{
        key: 'record_concern',
        text: fixed(language).recordConcern,
    }];
}

function incompleteConcernPieces(language) {
    return [{
        key: 'incomplete_concern',
        text: fixed(language).incompleteConcern,
    }];
}

function callbackConfirmationPieces(language) {
    return [{
        key: 'callback_confirmation',
        text: fixed(language).callbackConfirmation,
    }];
}

function recordingTooShortPieces(language) {
    return [{
        key: 'recording_too_short',
        text: fixed(language).goodbyeNoInput,
    }];
}

function genericErrorPieces(language = 'en') {
    return [{
        key: 'generic_error',
        text: fixed(language).genericError,
    }];
}

function ticketFailedPieces(language = 'en') {
    return [{ key: 'ticket_failed', text: fixed(language).ticketFailed }];
}

function noAssetsPieces(language) {
    return [{
        key: 'no_assets',
        text: t(language).noAssets,
    }];
}

// Spoken to a returning caller whose language preference is already on file,
// confirms it (press 1) or lets them change it (press 2) before going further.
function welcomeBackPieces(language) {
    return [
        { key: 'welcome_back', text: t(language).welcomeBack },
        repeatOptionPiece(language),
    ];
}

function invalidRetryPieces(language, innerPieces) {
    return [{ key: 'invalid_retry_prefix', text: t(language).invalidRetryPrefix }, ...innerPieces];
}

function noInputRetryPieces(language, innerPieces) {
    return [{
        key: 'no_input_retry',
        text: fixed(language).noInputRetry,
    }, ...innerPieces];
}

function goodbyeNoInputPieces(language) {
    return [{ key: 'goodbye_no_input', text: fixed(language).goodbyeNoInput }];
}

function existingUnregisteredPieces(language) {
    return [
        { key: 'existing_unregistered', text: fixed(language).existingRequest },
        repeatOptionPiece(language),
    ];
}

function goodbyePieces(language) {
    return [{ key: 'goodbye', text: fixed(language).goodbye }];
}

function assetSelectionPieces(assets, language) {
    return [
        { key: 'select_asset', text: t(language).selectAsset },
        ...assets.flatMap((a, i) => [namePiece(a.asset_name), pressPiece(i + 1, language)]),
        ...(assets.length < 9 ? [repeatOptionPiece(language)] : []),
    ];
}

function issueSelectionPieces(issueTypes, language) {
    return [
        { key: 'select_issue', text: t(language).selectIssue },
        ...issueTypes.flatMap((x, i) => [namePiece(x.issue_name), pressPiece(i + 1, language)]),
        ...(issueTypes.length < 9 ? [repeatOptionPiece(language)] : []),
    ];
}

function existingTicketPieces(ticketCode, status, language) {
    const spokenStatus = String(status || 'unknown status')
        .replace(/_/g, ' ')
        .toLowerCase();

    if (language === 'en') {
        const [ticketCodePiece] = ticketCodePieces(ticketCode);
        return [{
            key: null,
            language: 'en',
            text: `${t(language).existingTicketPrefix} ${ticketCodePiece.text}, ${t(language).existingTicketStatusPrefix} ${spokenStatus}. ${fixed(language).teamFollowup}`,
        }];
    }

    return [
        { key: 'existing_ticket_prefix', text: t(language).existingTicketPrefix },
        ...ticketCodePieces(ticketCode),
        { key: 'existing_ticket_status_prefix', text: t(language).existingTicketStatusPrefix },
        { key: null, text: spokenStatus, translatable: true },
        {
            key: null,
            text: fixed(language).teamFollowup,
        },
    ];
}

function ticketCreatedPieces(ticketCode, language) {
    if (language === 'en') {
        const [ticketCodePiece] = ticketCodePieces(ticketCode);
        return [{
            key: null,
            language: 'en',
            text: `${t(language).ticketCreatedPrefix} ${ticketCodePiece.text}. ${t(language).ticketCreatedSuffix}`,
        }];
    }

    return [
        { key: 'ticket_created_prefix', text: t(language).ticketCreatedPrefix },
        ...ticketCodePieces(ticketCode),
        { key: 'ticket_created_suffix', text: t(language).ticketCreatedSuffix },
    ];
}

// Every fixed (non-dynamic) phrase for a language, used by the recording manifest
// generator (scripts/generate-audio-manifest.js), not by the call flow itself.
function allFixedPieces(language) {
    const s = t(language);
    return [
        { key: 'no_assets', text: s.noAssets },
        { key: 'invalid_retry_prefix', text: s.invalidRetryPrefix },
        { key: 'goodbye_no_input', text: fixed(language).goodbyeNoInput },
        { key: 'select_asset', text: s.selectAsset },
        { key: 'select_issue', text: s.selectIssue },
        { key: 'existing_ticket_prefix', text: s.existingTicketPrefix },
        { key: 'existing_ticket_status_prefix', text: s.existingTicketStatusPrefix },
        { key: 'ticket_created_prefix', text: s.ticketCreatedPrefix },
        { key: 'ticket_created_suffix', text: s.ticketCreatedSuffix },
        { key: 'welcome_back', text: s.welcomeBack },
    ];
}

module.exports = {
    GENERIC_ERROR_PROMPT,
    TICKET_FAILED_PROMPT,
    welcomeLanguagePieces,
    selcoKnowledgePieces,
    registeredNumberPieces,
    invalidMobileNumberPieces,
    mobileVerificationFailedPieces,
    pincodePieces,
    invalidPincodePieces,
    pincodeNotFoundPieces,
    locationFoundPieces,
    recordConcernPieces,
    incompleteConcernPieces,
    callbackConfirmationPieces,
    recordingTooShortPieces,
    existingUnregisteredPieces,
    goodbyePieces,
    genericErrorPieces,
    ticketFailedPieces,
    noAssetsPieces,
    welcomeBackPieces,
    invalidRetryPieces,
    noInputRetryPieces,
    goodbyeNoInputPieces,
    assetSelectionPieces,
    issueSelectionPieces,
    existingTicketPieces,
    ticketCreatedPieces,
    allFixedPieces,
    pressPiece,
    digitPiece,
    slugify,
};
