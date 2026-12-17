import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';

import '../../router/app_router.dart';
import '../i18n/help_text.dart';
import '../i18n/ui_text.dart';
import 'info_frame.dart';

/// CRM toll-free number. The design's number is a sample; the real one is
/// not known yet, so the card says it is coming.
const String? kHelpTollFreeNumber = null;

/// Help Section: CRM number, walkthrough videos, FAQs. Opens from login
/// ("Visit the Help Section") and from the side menu.
@RoutePage(name: 'FieldHelpRoute')
class FieldHelpPage extends StatelessWidget {
  const FieldHelpPage({super.key});

  @override
  Widget build(BuildContext context) {
    final soon = FieldText.body9.copyWith(color: FieldColors.textSecondary);
    Widget note(UiText t) => Padding(
          padding: const EdgeInsets.only(top: FieldSpace.s3),
          child: Text(context.ui(t), style: soon),
        );
    return InfoPageFrame(
      title: context.ui(HelpText.title),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          FieldHelpCard(
            icon: FieldIcons.phone,
            title: context.ui(HelpText.crmTitle),
            body: context.ui(HelpText.crmBody),
            children: [
              if (kHelpTollFreeNumber != null)
                FieldContactButton(label: context.ui(HelpText.tollFree), value: kHelpTollFreeNumber!)
              else
                note(HelpText.tollFreeSoon),
            ],
          ),
          const SizedBox(height: FieldSpace.s4),
          FieldHelpCard(
            icon: FieldIcons.video,
            title: context.ui(HelpText.videosTitle),
            body: context.ui(HelpText.videosBody),
            // The design's three videos are samples; none exist yet.
            children: [note(HelpText.videosSoon)],
          ),
          const SizedBox(height: FieldSpace.s4),
          FieldHelpCard(
            icon: FieldIcons.help,
            title: context.ui(HelpText.faqTitle),
            body: context.ui(HelpText.faqBody),
            children: [
              FieldAccordion(items: [for (final (q, a) in HelpText.faq) (context.ui(q), context.ui(a))]),
            ],
          ),
        ],
      ),
    );
  }
}
