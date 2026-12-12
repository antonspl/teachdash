## MODIFIED Requirements

### Requirement: R8 Security headers

Web application responses SHALL carry a Content Security Policy, `X-Content-Type-Options`
and `Referrer-Policy` headers, and SHALL NOT allow other sites to frame the application.
The application SHALL work under that policy.

#### Scenario: web-client/R8-S1 Page is served with security headers and works under them
- **GIVEN** the local stack is running
- **WHEN** a user opens `/`
- **THEN** the response has a Content Security Policy with `default-src 'self'` and `frame-ancestors 'none'`
- **AND** the response has `X-Content-Type-Options: nosniff` and a `Referrer-Policy` header
- **AND** the login page it redirects to renders with no Content Security Policy violations, except that in WebKit, when the page has a native `<select>`, the two console messages WebKit logs for its own internal inline style ("Refused to apply a stylesheet because its hash, its nonce, or 'unsafe-inline' appears in neither the style-src directive nor the default-src directive of the Content Security Policy." and "CSP violation: style-src-attr inline") are ignored; any other console error or violation still fails the scenario

#### Scenario: web-client/R8-S2 Rendered content with formulas works under the unchanged policy
- **GIVEN** a page that shows content through the shared content renderer, with inline and display formulas (for example `$\frac{a}{b}$` and `$$E = mc^2$$`), served with the Content Security Policy header of the running stack, in Chromium and WebKit (the engines the end-to-end projects run; Firefox is checked by hand, not by this scenario)
- **WHEN** the page loads and the formulas are drawn
- **THEN** the browser reports no Content Security Policy violation and logs no console error
- **AND** the formulas are laid out: the fraction line of `\frac{a}{b}` is drawn with a height greater than zero and the numerator sits above the denominator
- **AND** the policy has no `'unsafe-inline'` in any directive, and it has no `style-src`, `style-src-attr` or `font-src` directive that the policy of R8-S1 did not have
