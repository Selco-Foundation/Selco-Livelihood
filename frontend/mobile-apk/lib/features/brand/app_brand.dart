import 'package:field_ui/field_ui.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_svg/flutter_svg.dart';

const _logos = 'assets/images/brand';

/// SETU logos and names for the field_ui screens. Which file goes where
/// follows the design's Logos README: white logos on the teal header and
/// side menu, the coloured stacked logo on white.
final appBrand = FieldBrand(
  appName: 'SETU',
  logoOnDark: SvgPicture.asset('$_logos/setu-white-primary-combo-1.svg', height: 32),
  logoMarkOnDark: SvgPicture.asset('$_logos/setu-white-primary.svg', height: 64),
  logoStacked: SvgPicture.asset('$_logos/setu-colored-primary-combo-2.svg', height: 120),
  poweredBy: 'SELCO',
  loginLogo: SvgPicture.asset('$_logos/setu-white-primary.svg', height: 40),
  loginHero: Image.asset('$_logos/login-hero.webp', fit: BoxFit.cover, alignment: Alignment.topCenter),
  // Plays once (the WebP's loop count is 1) and stays on the full logo.
  splashAnimation: Image.asset('$_logos/setu-splash.webp', fit: BoxFit.contain, gaplessPlayback: true),
);
