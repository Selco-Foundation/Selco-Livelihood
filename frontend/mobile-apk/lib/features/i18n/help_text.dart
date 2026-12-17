import 'ui_text.dart';

/// Help, Privacy and Terms texts (L1). Help copy is the design's; the CRM
/// number and the videos are not known yet, so their cards say so.
abstract final class HelpText {
  static const title = UiText('NEW_UI_HELP_TITLE', 'Help Section');
  static const crmTitle = UiText('NEW_UI_HELP_CRM_TITLE', 'CRM Toll-free Number');
  static const crmBody = UiText(
    'NEW_UI_HELP_CRM_BODY',
    'Call our support team for help with your solar installation or AMC reports.',
  );
  static const tollFree = UiText('NEW_UI_HELP_TOLL_FREE', 'Toll-free Number:');
  static const tollFreeSoon = UiText('NEW_UI_HELP_TOLL_FREE_SOON', 'The toll-free number will be added soon.');
  static const videosTitle = UiText('NEW_UI_HELP_VIDEOS_TITLE', 'Walkthrough Video Library');
  static const videosBody = UiText(
    'NEW_UI_HELP_VIDEOS_BODY',
    'Short videos on finding, sending and downloading your installation reports.',
  );
  static const videosSoon = UiText('NEW_UI_HELP_VIDEOS_SOON', 'Walkthrough videos are coming soon.');
  static const faqTitle = UiText('NEW_UI_HELP_FAQ_TITLE', 'FAQs');
  static const faqBody = UiText(
    'NEW_UI_HELP_FAQ_BODY',
    'Quick answers about offline work, completion codes and rejected reports.',
  );

  static const faq = [
    (
      UiText('NEW_UI_HELP_FAQ_1_Q', 'Can I fill a report without network?'),
      UiText(
        'NEW_UI_HELP_FAQ_1_A',
        'Yes. Bookmark the installation while you have network. You can then fill every step offline, '
            'and it sends once you are back online.',
      ),
    ),
    (
      UiText('NEW_UI_HELP_FAQ_2_Q', 'What if I leave a report halfway?'),
      UiText(
        'NEW_UI_HELP_FAQ_2_A',
        'Everything is saved on the phone as you type. Open the installation again and continue from where you stopped.',
      ),
    ),
    (
      UiText('NEW_UI_HELP_FAQ_3_Q', 'The end user did not get the completion code. What do I do?'),
      UiText(
        'NEW_UI_HELP_FAQ_3_A',
        'Wait 30 seconds and tap Resend code. Check that the phone number is correct. '
            'If it still does not arrive, call the CRM toll-free number.',
      ),
    ),
    (
      UiText('NEW_UI_HELP_FAQ_4_Q', 'Why was my report rejected?'),
      UiText(
        'NEW_UI_HELP_FAQ_4_A',
        'The reason is shown on the card and at the top of the report. '
            'Fix only the steps marked Needs fix, then tap Resubmit for approval.',
      ),
    ),
    (
      UiText('NEW_UI_HELP_FAQ_5_Q', 'How do I download approved reports?'),
      UiText(
        'NEW_UI_HELP_FAQ_5_A',
        'Open the Approved tab. Tap Download on a card for one report, '
            'or Download at the top to pick dates, projects and districts.',
      ),
    ),
  ];

  // Privacy and Terms (the web pages the old app showed in a dialog).
  static const loading = UiText('COMMON_LOADING', 'Loading');
  static const notConfigured = UiText('LOGIN_POLICY_URL_NOT_CONFIGURED', 'This page is not available yet.');
  static const pageFailed = UiText(
    'NEW_UI_POLICY_LOAD_FAILED',
    'Could not open this page. Check your network and try again.',
  );
  static const retry = UiText('COMMON_RETRY', 'Retry');
}
