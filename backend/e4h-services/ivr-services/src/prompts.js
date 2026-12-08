// Asset/issue names come from Setu4Livelihood in English; pieces marked `translatable`
// get translated into the call's language before TTS (see src/services/sarvam.js).
//
// Every spoken prompt is built as an array of "pieces" ({ key, text }), always
// synthesized via TTS (see src/services/speech.js).

const { slugify } = require('./services/audio');

const GENERIC_ERROR_PROMPT =
    'We are unable to process your request at the moment. Please try again after some time.';
const TICKET_FAILED_PROMPT =
    'We are unable to register your issue at the moment. Please try again later.';

const STRINGS = {
    en: {
        noAssets:
            'We could not find any registered assets linked to your account. Please contact the concerned team for assistance.',
        invalidRetryPrefix: 'Sorry, that was not a valid option.',
        selectAsset: 'Please select your asset.',
        selectIssue: 'Please select the issue.',
        existingTicketPrefix: 'A ticket already exists for this issue. Your ticket number is',
        existingTicketStatusPrefix: 'The current status is',
        ticketCreatedPrefix: 'Your issue has been registered successfully. Your ticket number is',
        welcomeBack:
            'Welcome back. To continue in English and raise issue, press 1. To change your language, press 2.',
    },
    kn: {
        noAssets:
            'ನಿಮ್ಮ ಖಾತೆಗೆ ನೋಂದಾಯಿತ ಯಾವುದೇ ಸಾಧನಗಳು ಕಂಡುಬಂದಿಲ್ಲ. ದಯವಿಟ್ಟು ಸಂಬಂಧಪಟ್ಟ ತಂಡವನ್ನು ಸಂಪರ್ಕಿಸಿ.',
        invalidRetryPrefix: 'ಕ್ಷಮಿಸಿ, ಅದು ಸರಿಯಾದ ಆಯ್ಕೆಯಲ್ಲ.',
        selectAsset: 'ದಯವಿಟ್ಟು ನಿಮ್ಮ ಸಾಧನವನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
        selectIssue: 'ದಯವಿಟ್ಟು ಸಮಸ್ಯೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
        existingTicketPrefix: 'ಈ ಸಮಸ್ಯೆಗೆ ಈಗಾಗಲೇ ಒಂದು ಟಿಕೆಟ್ ಇದೆ. ನಿಮ್ಮ ಟಿಕೆಟ್ ಸಂಖ್ಯೆ',
        existingTicketStatusPrefix: 'ಪ್ರಸ್ತುತ ಸ್ಥಿತಿ',
        ticketCreatedPrefix: 'ನಿಮ್ಮ ಸಮಸ್ಯೆಯನ್ನು ಯಶಸ್ವಿಯಾಗಿ ನೋಂದಾಯಿಸಲಾಗಿದೆ. ನಿಮ್ಮ ಟಿಕೆಟ್ ಸಂಖ್ಯೆ',
        welcomeBack:
            'ಮತ್ತೆ ಸ್ವಾಗತ. ಕನ್ನಡದಲ್ಲಿ ಮುಂದುವರಿಸಿ ಸಮಸ್ಯೆ ವರದಿ ಮಾಡಲು 1 ಒತ್ತಿ. ಭಾಷೆ ಬದಲಾಯಿಸಲು 2 ಒತ್ತಿ.',
    },
    hi: {
        noAssets: 'आपके खाते के लिए कोई पंजीकृत संपत्ति नहीं मिली। कृपया संबंधित टीम से संपर्क करें।',
        invalidRetryPrefix: 'क्षमा करें, यह एक मान्य विकल्प नहीं था।',
        selectAsset: 'कृपया अपनी संपत्ति चुनें।',
        selectIssue: 'कृपया समस्या चुनें।',
        existingTicketPrefix: 'इस समस्या के लिए पहले से एक टिकट मौजूद है। आपका टिकट नंबर',
        existingTicketStatusPrefix: 'वर्तमान स्थिति',
        ticketCreatedPrefix: 'आपकी समस्या सफलतापूर्वक दर्ज कर ली गई है। आपका टिकट नंबर',
        welcomeBack:
            'वापसी पर स्वागत है। हिंदी में जारी रखने और समस्या दर्ज करने के लिए 1 दबाएं। भाषा बदलने के लिए 2 दबाएं।',
    },
    mr: {
        noAssets:
            'तुमच्या खात्यासाठी कोणतीही नोंदणीकृत मालमत्ता आढळली नाही. कृपया संबंधित टीमशी संपर्क साधा.',
        invalidRetryPrefix: 'माफ करा, तो वैध पर्याय नव्हता.',
        selectAsset: 'कृपया तुमची मालमत्ता निवडा.',
        selectIssue: 'कृपया समस्या निवडा.',
        existingTicketPrefix: 'या समस्येसाठी आधीच तिकीट अस्तित्वात आहे. तुमचा तिकीट क्रमांक',
        existingTicketStatusPrefix: 'सध्याची स्थिती आहे',
        ticketCreatedPrefix: 'तुमची समस्या यशस्वीरित्या नोंदवली गेली आहे. तुमचा तिकीट क्रमांक',
        welcomeBack:
            'पुन्हा स्वागत आहे. मराठीत सुरू ठेवण्यासाठी आणि समस्या नोंदवण्यासाठी 1 दाबा. भाषा बदलण्यासाठी 2 दाबा.',
    },
    or: {
        noAssets:
            'ଆପଣଙ୍କ ଖାତା ପାଇଁ କୌଣସି ପଞ୍ଜୀକୃତ ସମ୍ପତ୍ତି ମିଳିଲା ନାହିଁ। ଦୟାକରି ସମ୍ବନ୍ଧିତ ଦଳ ସହିତ ଯୋଗାଯୋଗ କରନ୍ତୁ।',
        invalidRetryPrefix: 'କ୍ଷମା କରନ୍ତୁ, ତାହା ଏକ ବୈଧ ବିକଳ୍ପ ନଥିଲା।',
        selectAsset: 'ଦୟାକରି ଆପଣଙ୍କ ସମ୍ପତ୍ତି ବାଛନ୍ତୁ।',
        selectIssue: 'ଦୟାକରି ସମସ୍ୟା ବାଛନ୍ତୁ।',
        existingTicketPrefix: 'ଏହି ସମସ୍ୟା ପାଇଁ ପୂର୍ବରୁ ଏକ ଟିକେଟ୍ ଅଛି। ଆପଣଙ୍କ ଟିକେଟ୍ ନମ୍ବର',
        existingTicketStatusPrefix: 'ବର୍ତ୍ତମାନର ସ୍ଥିତି ହେଉଛି',
        ticketCreatedPrefix: 'ଆପଣଙ୍କ ସମସ୍ୟା ସଫଳତାର ସହ ପଞ୍ଜୀକୃତ ହୋଇଛି। ଆପଣଙ୍କ ଟିକେଟ୍ ନମ୍ବର',
        welcomeBack:
            'ପୁଣି ସ୍ୱାଗତ। ଓଡ଼ିଆରେ ଜାରି ରଖିବାକୁ ଏବଂ ସମସ୍ୟା ଦାଖଲ କରିବାକୁ 1 ଦବାନ୍ତୁ। ଭାଷା ପରିବର୍ତ୍ତନ କରିବାକୁ 2 ଦବାନ୍ତୁ।',
    },
    // Assamese isn't supported by Sarvam yet, so this is spoken via ElevenLabs, not
    // verified to sound correct until that's tested, unlike the Sarvam-backed languages.
    as: {
        noAssets:
            "আপোনাৰ একাউণ্টৰ বাবে কোনো পঞ্জীয়নভুক্ত সম্পত্তি পোৱা নগ'ল। অনুগ্ৰহ কৰি সম্পৰ্কীয় দলৰ সৈতে যোগাযোগ কৰক।",
        invalidRetryPrefix: 'দুঃখিত, সেয়া এটা বৈধ বিকল্প নাছিল।',
        selectAsset: 'অনুগ্ৰহ কৰি আপোনাৰ সম্পত্তি বাছক।',
        selectIssue: 'অনুগ্ৰহ কৰি সমস্যাটো বাছক।',
        existingTicketPrefix: 'এই সমস্যাৰ বাবে ইতিমধ্যে এটা টিকট আছে। আপোনাৰ টিকট নম্বৰ',
        existingTicketStatusPrefix: 'বৰ্তমান অৱস্থা হৈছে',
        ticketCreatedPrefix: 'আপোনাৰ সমস্যা সফলতাৰে পঞ্জীয়ন কৰা হৈছে। আপোনাৰ টিকট নম্বৰ',
        welcomeBack:
            'পুনৰ স্বাগতম। অসমীয়াত অব্যাহত ৰাখিবলৈ আৰু সমস্যা দাখিল কৰিবলৈ 1 টিপক। ভাষা সলনি কৰিবলৈ 2 টিপক।',
    },
};

const FIXED_STRINGS = {
    en: {
        repeatOptions: 'To hear these options again, press 9.',
        noInputRetry: 'We did not receive any input. Please try again.',
        goodbyeNoInput: 'We did not receive a valid response. Please try again after some time. Thank you for calling Selco Foundation.',
        selcoKnowledge: 'Are you currently associated with Selco Foundation? Press 1 if you are an existing Selco user, or press 2 if you are a new user.',
        registeredNumber: 'Please enter your ten-digit registered mobile number.',
        invalidMobileNumber: 'The mobile number must be exactly ten digits.',
        mobileVerificationFailed: 'Someone from our Selco team will get back to you shortly.',
        pincode: 'Please enter your six-digit PIN code.',
        invalidPincode: 'The PIN code must be exactly six digits.',
        pincodeNotFound: 'We could not find a location for this PIN code.',
        locationState: 'Your state is',
        locationDistrict: 'and your district is',
        recordConcern: 'After the beep, please tell us your name, asset, and the concern you are facing.',
        incompleteConcern: 'We could not identify your name, asset, and concern. Please provide all three after the beep.',
        callbackConfirmation: 'Thank you for sharing your concern. Someone from the Selco team will get back to you shortly.',
        existingRequest: 'We have already recorded your query. Our team will contact you shortly. To raise another query, press 1. Otherwise, press 2.',
        goodbye: 'Thank you for calling Selco Foundation.',
        genericError: GENERIC_ERROR_PROMPT,
        teamFollowup: 'Our team will look into it shortly. Thank you.',
        ticketFailed: TICKET_FAILED_PROMPT,
    },
    kn: {
        repeatOptions: 'ಈ ಆಯ್ಕೆಗಳನ್ನು ಮತ್ತೆ ಕೇಳಲು ಒಂಬತ್ತು ಒತ್ತಿ.',
        noInputRetry: 'ಯಾವುದೇ ಇನ್‌ಪುಟ್ ಸಿಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
        goodbyeNoInput: 'ನಮಗೆ ಸರಿಯಾದ ಪ್ರತಿಕ್ರಿಯೆ ಸಿಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ. ಸೆಲ್ಕೊ ಫೌಂಡೇಶನ್‌ಗೆ ಕರೆ ಮಾಡಿದ್ದಕ್ಕಾಗಿ ಧನ್ಯವಾದಗಳು.',
        selcoKnowledge: 'ನೀವು ಪ್ರಸ್ತುತ ಸೆಲ್ಕೊ ಫೌಂಡೇಶನ್‌ನೊಂದಿಗೆ ಸಂಬಂಧ ಹೊಂದಿದ್ದೀರಾ? ನೀವು ಈಗಾಗಲೇ ಸೆಲ್ಕೊ ಬಳಕೆದಾರರಾಗಿದ್ದರೆ ಒಂದು ಒತ್ತಿ. ನೀವು ಹೊಸ ಬಳಕೆದಾರರಾಗಿದ್ದರೆ ಎರಡು ಒತ್ತಿ.',
        registeredNumber: 'ದಯವಿಟ್ಟು ನಿಮ್ಮ ಹತ್ತು ಅಂಕಿಯ ನೋಂದಾಯಿತ ಮೊಬೈಲ್ ಸಂಖ್ಯೆಯನ್ನು ನಮೂದಿಸಿ.',
        invalidMobileNumber: 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಸರಿಯಾಗಿ ಹತ್ತು ಅಂಕಿಗಳನ್ನು ಹೊಂದಿರಬೇಕು.',
        mobileVerificationFailed: 'ನಮ್ಮ ಸೆಲ್ಕೊ ತಂಡದವರು ಶೀಘ್ರದಲ್ಲೇ ನಿಮ್ಮನ್ನು ಸಂಪರ್ಕಿಸುತ್ತಾರೆ. ಧನ್ಯವಾದಗಳು.',
        pincode: 'ದಯವಿಟ್ಟು ನಿಮ್ಮ ಆರು ಅಂಕಿಯ ಪಿನ್ ಕೋಡ್ ನಮೂದಿಸಿ.',
        invalidPincode: 'ಪಿನ್ ಕೋಡ್ ಸರಿಯಾಗಿ ಆರು ಅಂಕಿಗಳನ್ನು ಹೊಂದಿರಬೇಕು.',
        pincodeNotFound: 'ಈ ಪಿನ್ ಕೋಡ್‌ಗೆ ಸ್ಥಳವನ್ನು ಕಂಡುಹಿಡಿಯಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.',
        locationState: 'ನಿಮ್ಮ ರಾಜ್ಯ',
        locationDistrict: 'ಮತ್ತು ನಿಮ್ಮ ಜಿಲ್ಲೆ',
        recordConcern: 'ಬೀಪ್ ಶಬ್ದದ ನಂತರ, ದಯವಿಟ್ಟು ನಿಮ್ಮ ಹೆಸರು, ಸಾಧನ ಮತ್ತು ನೀವು ಎದುರಿಸುತ್ತಿರುವ ಸಮಸ್ಯೆಯನ್ನು ತಿಳಿಸಿ.',
        incompleteConcern: 'ನಿಮ್ಮ ಹೆಸರು, ಸಾಧನ ಮತ್ತು ಸಮಸ್ಯೆಯನ್ನು ಗುರುತಿಸಲು ನಮಗೆ ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಬೀಪ್ ಶಬ್ದದ ನಂತರ ದಯವಿಟ್ಟು ಮೂರನ್ನೂ ತಿಳಿಸಿ.',
        callbackConfirmation: 'ನಿಮ್ಮ ಸಮಸ್ಯೆಯನ್ನು ಹಂಚಿಕೊಂಡಿದ್ದಕ್ಕಾಗಿ ಧನ್ಯವಾದಗಳು. ಸೆಲ್ಕೊ ತಂಡದವರು ಶೀಘ್ರದಲ್ಲೇ ನಿಮ್ಮನ್ನು ಸಂಪರ್ಕಿಸುತ್ತಾರೆ.',
        existingRequest: 'ನಿಮ್ಮ ಹಿಂದಿನ ವಿನಂತಿಯನ್ನು ನಾವು ಈಗಾಗಲೇ ದಾಖಲಿಸಿದ್ದೇವೆ. ನಮ್ಮ ತಂಡ ಶೀಘ್ರದಲ್ಲೇ ನಿಮ್ಮನ್ನು ಸಂಪರ್ಕಿಸುತ್ತದೆ. ಮತ್ತೊಂದು ವಿನಂತಿಯನ್ನು ದಾಖಲಿಸಲು ಒಂದು ಒತ್ತಿ. ಇಲ್ಲದಿದ್ದರೆ ಎರಡು ಒತ್ತಿ.',
        goodbye: 'ಸೆಲ್ಕೊ ಫೌಂಡೇಶನ್‌ಗೆ ಕರೆ ಮಾಡಿದ್ದಕ್ಕಾಗಿ ಧನ್ಯವಾದಗಳು.',
        genericError: 'ಈ ಸಮಯದಲ್ಲಿ ನಿಮ್ಮ ವಿನಂತಿಯನ್ನು ಪ್ರಕ್ರಿಯೆಗೊಳಿಸಲು ಸಾಧ್ಯವಾಗುತ್ತಿಲ್ಲ. ದಯವಿಟ್ಟು ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
        teamFollowup: 'ನಮ್ಮ ತಂಡ ಶೀಘ್ರದಲ್ಲೇ ಇದನ್ನು ಪರಿಶೀಲಿಸುತ್ತದೆ. ಧನ್ಯವಾದಗಳು.',
        ticketFailed: 'ಈ ಸಮಯದಲ್ಲಿ ನಿಮ್ಮ ಸಮಸ್ಯೆಯನ್ನು ನೋಂದಾಯಿಸಲು ಸಾಧ್ಯವಾಗುತ್ತಿಲ್ಲ. ದಯವಿಟ್ಟು ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
    },
    as: {
        repeatOptions: 'এই বিকল্পসমূহ পুনৰ শুনিবলৈ ন টিপক।',
        noInputRetry: 'আমি কোনো ইনপুট পোৱা নাই। অনুগ্ৰহ কৰি পুনৰ চেষ্টা কৰক।',
        goodbyeNoInput: 'আমি কোনো বৈধ উত্তৰ পোৱা নাই। অনুগ্ৰহ কৰি কিছু সময়ৰ পিছত পুনৰ চেষ্টা কৰক। ছেলকো ফাউণ্ডেচনলৈ ফোন কৰাৰ বাবে ধন্যবাদ।',
        selcoKnowledge: 'আপুনি বৰ্তমান ছেলকো ফাউণ্ডেচনৰ সৈতে জড়িত নেকি? যদি আপুনি ইতিমধ্যে ছেলকো ব্যৱহাৰকাৰী, তেন্তে এক টিপক। যদি আপুনি নতুন ব্যৱহাৰকাৰী, তেন্তে দুই টিপক।',
        registeredNumber: 'অনুগ্ৰহ কৰি আপোনাৰ দহ অংকৰ পঞ্জীয়নভুক্ত মোবাইল নম্বৰ দিয়ক।',
        invalidMobileNumber: 'মোবাইল নম্বৰটো ঠিক দহ অংকৰ হব লাগিব।',
        mobileVerificationFailed: 'আমাৰ ছেলকো দলৰ কোনোবাই শীঘ্ৰেই আপোনাৰ সৈতে যোগাযোগ কৰিব। ধন্যবাদ।',
        pincode: 'অনুগ্ৰহ কৰি আপোনাৰ ছয় অংকৰ পিন কোড দিয়ক।',
        invalidPincode: 'পিন কোডটো ঠিক ছয় অংকৰ হব লাগিব।',
        pincodeNotFound: 'এই পিন কোডৰ বাবে কোনো স্থান পোৱা নগল।',
        locationState: 'আপোনাৰ ৰাজ্য',
        locationDistrict: 'আৰু আপোনাৰ জিলা',
        recordConcern: 'বীপৰ পিছত, অনুগ্ৰহ কৰি আপোনাৰ নাম, সঁজুলি আৰু আপুনি সন্মুখীন হোৱা সমস্যাটোৰ বিষয়ে কওক।',
        incompleteConcern: 'আমি আপোনাৰ নাম, সঁজুলি আৰু সমস্যা চিনাক্ত কৰিব নোৱাৰিলোঁ। অনুগ্ৰহ কৰি বিপৰ পিছত তিনিওটা কওক।',
        callbackConfirmation: 'আপোনাৰ সমস্যাটো জনোৱাৰ বাবে ধন্যবাদ। ছেলকো দলৰ কোনোবাই শীঘ্ৰেই আপোনাৰ সৈতে যোগাযোগ কৰিব।',
        existingRequest: 'আমি আপোনাৰ আগৰ অনুৰোধ ইতিমধ্যে ৰেকৰ্ড কৰিছোঁ। আমাৰ দলে শীঘ্ৰেই আপোনাৰ সৈতে যোগাযোগ কৰিব। আন এটা অনুৰোধ জনাবলৈ এক টিপক। নহলে দুই টিপক।',
        goodbye: 'ছেলকো ফাউণ্ডেচনলৈ ফোন কৰাৰ বাবে ধন্যবাদ।',
        genericError: 'এই মুহূর্তত আপোনাৰ অনুৰোধ প্ৰক্ৰিয়া কৰিব পৰা নাই। অনুগ্ৰহ কৰি কিছু সময়ৰ পিছত পুনৰ চেষ্টা কৰক।',
        teamFollowup: 'আমাৰ দলে শীঘ্ৰেই বিষয়টো পৰীক্ষা কৰিব। ধন্যবাদ।',
        ticketFailed: 'এই মুহূর্তত আপোনাৰ সমস্যা পঞ্জীয়ন কৰিব পৰা নাই। অনুগ্ৰহ কৰি পিছত পুনৰ চেষ্টা কৰক।',
    },
    hi: {
        repeatOptions: 'इन विकल्पों को दोबारा सुनने के लिए नौ दबाएँ।',
        noInputRetry: 'हमें कोई इनपुट नहीं मिला। कृपया दोबारा प्रयास करें।',
        goodbyeNoInput: 'हमें कोई मान्य उत्तर नहीं मिला। कृपया कुछ समय बाद दोबारा प्रयास करें। सेल्को फाउंडेशन को कॉल करने के लिए धन्यवाद।',
        selcoKnowledge: 'क्या आप वर्तमान में सेल्को फाउंडेशन से जुड़े हैं? यदि आप पहले से सेल्को उपयोगकर्ता हैं तो एक दबाएँ। यदि आप नए उपयोगकर्ता हैं तो दो दबाएँ।',
        registeredNumber: 'कृपया अपना दस अंकों का पंजीकृत मोबाइल नंबर दर्ज करें।',
        invalidMobileNumber: 'मोबाइल नंबर ठीक दस अंकों का होना चाहिए।',
        mobileVerificationFailed: 'हमारी सेल्को टीम का कोई सदस्य जल्द ही आपसे संपर्क करेगा। धन्यवाद।',
        pincode: 'कृपया अपना छह अंकों का पिन कोड दर्ज करें।',
        invalidPincode: 'पिन कोड ठीक छह अंकों का होना चाहिए।',
        pincodeNotFound: 'इस पिन कोड के लिए स्थान नहीं मिला।',
        locationState: 'आपका राज्य है',
        locationDistrict: 'और आपका जिला है',
        recordConcern: 'बीप के बाद, कृपया अपना नाम, उपकरण और आपको हो रही समस्या बताएँ।',
        incompleteConcern: 'हम आपका नाम, उपकरण और समस्या पहचान नहीं पाए। कृपया बीप के बाद तीनों बताएँ।',
        callbackConfirmation: 'अपनी समस्या साझा करने के लिए धन्यवाद। सेल्को टीम का कोई सदस्य जल्द ही आपसे संपर्क करेगा।',
        existingRequest: 'हमने आपकी पिछली शिकायत पहले ही दर्ज कर ली है। हमारी टीम जल्द ही आपसे संपर्क करेगी। दूसरी शिकायत दर्ज करने के लिए एक दबाएँ। अन्यथा दो दबाएँ।',
        goodbye: 'सेल्को फाउंडेशन को कॉल करने के लिए धन्यवाद।',
        genericError: 'अभी हम आपके अनुरोध को पूरा नहीं कर पा रहे हैं। कृपया कुछ समय बाद दोबारा प्रयास करें।',
        teamFollowup: 'हमारी टीम जल्द ही इसकी जाँच करेगी। धन्यवाद।',
        ticketFailed: 'अभी हम आपकी समस्या दर्ज नहीं कर पा रहे हैं। कृपया बाद में दोबारा प्रयास करें।',
    },
    or: {
        repeatOptions: 'ଏହି ବିକଳ୍ପଗୁଡ଼ିକୁ ପୁଣି ଶୁଣିବା ପାଇଁ ନଅ ଦବାନ୍ତୁ।',
        noInputRetry: 'ଆମେ କୌଣସି ଇନପୁଟ ପାଇଲୁ ନାହିଁ। ଦୟାକରି ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।',
        goodbyeNoInput: 'ଆମେ କୌଣସି ବୈଧ ଉତ୍ତର ପାଇଲୁ ନାହିଁ। ଦୟାକରି କିଛି ସମୟ ପରେ ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ। ସେଲ୍କୋ ଫାଉଣ୍ଡେସନକୁ କଲ୍ କରିଥିବାରୁ ଧନ୍ୟବାଦ।',
        selcoKnowledge: 'ଆପଣ ବର୍ତ୍ତମାନ ସେଲ୍କୋ ଫାଉଣ୍ଡେସନ ସହିତ ଜଡ଼ିତ ଅଛନ୍ତି କି? ଯଦି ଆପଣ ପୂର୍ବରୁ ସେଲ୍କୋ ବ୍ୟବହାରକାରୀ, ତେବେ ଏକ ଦବାନ୍ତୁ। ଯଦି ଆପଣ ନୂତନ ବ୍ୟବହାରକାରୀ, ତେବେ ଦୁଇ ଦବାନ୍ତୁ।',
        registeredNumber: 'ଦୟାକରି ଆପଣଙ୍କ ଦଶ ଅଙ୍କର ପଞ୍ଜୀକୃତ ମୋବାଇଲ ନମ୍ବର ଦିଅନ୍ତୁ।',
        invalidMobileNumber: 'ମୋବାଇଲ ନମ୍ବରଟି ଠିକ୍ ଦଶ ଅଙ୍କର ହେବା ଆବଶ୍ୟକ।',
        mobileVerificationFailed: 'ଆମ ସେଲ୍କୋ ଦଳର ଜଣେ ସଦସ୍ୟ ଶୀଘ୍ର ଆପଣଙ୍କ ସହ ଯୋଗାଯୋଗ କରିବେ। ଧନ୍ୟବାଦ।',
        pincode: 'ଦୟାକରି ଆପଣଙ୍କ ଛଅ ଅଙ୍କର ପିନ କୋଡ୍ ଦିଅନ୍ତୁ।',
        invalidPincode: 'ପିନ କୋଡ୍ ଠିକ୍ ଛଅ ଅଙ୍କର ହେବା ଆବଶ୍ୟକ।',
        pincodeNotFound: 'ଏହି ପିନ କୋଡ୍ ପାଇଁ ସ୍ଥାନ ମିଳିଲା ନାହିଁ।',
        locationState: 'ଆପଣଙ୍କ ରାଜ୍ୟ',
        locationDistrict: 'ଏବଂ ଆପଣଙ୍କ ଜିଲ୍ଲା',
        recordConcern: 'ବିପ୍ ପରେ, ଦୟାକରି ଆପଣଙ୍କ ନାମ, ଉପକରଣ ଏବଂ ଆପଣ ସମ୍ମୁଖୀନ ହେଉଥିବା ସମସ୍ୟା କୁହନ୍ତୁ।',
        incompleteConcern: 'ଆମେ ଆପଣଙ୍କ ନାମ, ଉପକରଣ ଏବଂ ସମସ୍ୟା ଚିହ୍ନଟ କରିପାରିଲୁ ନାହିଁ। ଦୟାକରି ବିପ୍ ପରେ ତିନୋଟିଯାକ କୁହନ୍ତୁ।',
        callbackConfirmation: 'ଆପଣଙ୍କ ସମସ୍ୟା ଜଣାଇଥିବାରୁ ଧନ୍ୟବାଦ। ସେଲ୍କୋ ଦଳର ଜଣେ ସଦସ୍ୟ ଶୀଘ୍ର ଆପଣଙ୍କ ସହ ଯୋଗାଯୋଗ କରିବେ।',
        existingRequest: 'ଆମେ ଆପଣଙ୍କ ପୂର୍ବ ଅନୁରୋଧ ଆଗରୁ ରେକର୍ଡ କରିଛୁ। ଆମ ଦଳ ଶୀଘ୍ର ଆପଣଙ୍କ ସହ ଯୋଗାଯୋଗ କରିବ। ଆଉ ଏକ ଅନୁରୋଧ ଜଣାଇବାକୁ ଏକ ଦବାନ୍ତୁ। ନଚେତ୍ ଦୁଇ ଦବାନ୍ତୁ।',
        goodbye: 'ସେଲ୍କୋ ଫାଉଣ୍ଡେସନକୁ କଲ୍ କରିଥିବାରୁ ଧନ୍ୟବାଦ।',
        genericError: 'ଏହି ସମୟରେ ଆମେ ଆପଣଙ୍କ ଅନୁରୋଧ ପ୍ରକ୍ରିୟା କରିପାରୁ ନାହୁଁ। ଦୟାକରି କିଛି ସମୟ ପରେ ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।',
        teamFollowup: 'ଆମ ଦଳ ଶୀଘ୍ର ଏହାକୁ ଯାଞ୍ଚ କରିବ। ଧନ୍ୟବାଦ।',
        ticketFailed: 'ଏହି ସମୟରେ ଆମେ ଆପଣଙ୍କ ସମସ୍ୟା ପଞ୍ଜୀକରଣ କରିପାରୁ ନାହୁଁ। ଦୟାକରି ପରେ ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।',
    },
    mr: {
        repeatOptions: 'हे पर्याय पुन्हा ऐकण्यासाठी नऊ दाबा.',
        noInputRetry: 'आम्हाला कोणताही इनपुट मिळाला नाही. कृपया पुन्हा प्रयत्न करा.',
        goodbyeNoInput: 'आम्हाला वैध प्रतिसाद मिळाला नाही. कृपया काही वेळाने पुन्हा प्रयत्न करा. सेल्को फाउंडेशनला कॉल केल्याबद्दल धन्यवाद.',
        selcoKnowledge: 'तुम्ही सध्या सेल्को फाउंडेशनशी संबंधित आहात का? तुम्ही आधीपासून सेल्को वापरकर्ता असाल तर एक दाबा. तुम्ही नवीन वापरकर्ता असाल तर दोन दाबा.',
        registeredNumber: 'कृपया तुमचा दहा अंकी नोंदणीकृत मोबाईल नंबर टाका.',
        invalidMobileNumber: 'मोबाईल नंबर बरोबर दहा अंकी असणे आवश्यक आहे.',
        mobileVerificationFailed: 'आमच्या सेल्को टीममधील सदस्य लवकरच तुमच्याशी संपर्क साधेल. धन्यवाद.',
        pincode: 'कृपया तुमचा सहा अंकी पिन कोड टाका.',
        invalidPincode: 'पिन कोड बरोबर सहा अंकी असणे आवश्यक आहे.',
        pincodeNotFound: 'या पिन कोडसाठी ठिकाण सापडले नाही.',
        locationState: 'तुमचे राज्य आहे',
        locationDistrict: 'आणि तुमचा जिल्हा आहे',
        recordConcern: 'बीपनंतर, कृपया तुमचे नाव, उपकरण आणि तुम्हाला येत असलेली समस्या सांगा.',
        incompleteConcern: 'आम्हाला तुमचे नाव, उपकरण आणि समस्या ओळखता आली नाही. कृपया बीपनंतर तिन्ही सांगा.',
        callbackConfirmation: 'तुमची समस्या सांगितल्याबद्दल धन्यवाद. सेल्को टीममधील सदस्य लवकरच तुमच्याशी संपर्क साधेल.',
        existingRequest: 'आम्ही तुमची मागील विनंती आधीच नोंदवली आहे. आमची टीम लवकरच तुमच्याशी संपर्क साधेल. दुसरी विनंती नोंदवण्यासाठी एक दाबा. अन्यथा दोन दाबा.',
        goodbye: 'सेल्को फाउंडेशनला कॉल केल्याबद्दल धन्यवाद.',
        genericError: 'सध्या आम्ही तुमच्या विनंतीवर प्रक्रिया करू शकत नाही. कृपया काही वेळाने पुन्हा प्रयत्न करा.',
        teamFollowup: 'आमची टीम लवकरच याची तपासणी करेल. धन्यवाद.',
        ticketFailed: 'सध्या आम्ही तुमची समस्या नोंदवू शकत नाही. कृपया नंतर पुन्हा प्रयत्न करा.',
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
    en: (word) => `Press ${word}.`,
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
    return { key: slugify(name), text: name, translatable: true };
}

// Each language segment is one single piece, one TTS call, with the digit word already
// spelled out inline, so Plivo never has to play back-to-back clips mid sentence.
function welcomeLanguagePieces() {
    const pieces = [
        { key: null, text: `Welcome to Setu for Livelihoods by Selco Foundation. For English press ${digitWord(1, 'en')}.`, language: 'en' },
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
            text: `${t(language).existingTicketPrefix} ${ticketCodePiece.text}. ${t(language).existingTicketStatusPrefix} ${spokenStatus}. Our team will look into it shortly. Thank you.`,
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
            text: `${t(language).ticketCreatedPrefix} ${ticketCodePiece.text}.`,
        }];
    }

    return [
        { key: 'ticket_created_prefix', text: t(language).ticketCreatedPrefix },
        ...ticketCodePieces(ticketCode),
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
