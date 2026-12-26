# Package compatibility

Choose a package and version to see all required SDK versions, including indirect dependencies. Share the page URL to share a selection.

<!--sdk-catalog-->

## Reading the list

- **npm** shows the highest published version recorded at the last check, excluding prereleases. Select older versions in the picker. A dash marks an empty dependency list or no recorded release.
- **Source** refers to the revision used to build this page. Run `npm ci` at the repository root before using a source creation command. Mixing source and npm builds is unverified.
- **Matching dependencies** mean that each SDK package can resolve to a single version. Verify game behavior and API migrations separately.

## Choosing versions

Web 0.3.0 requires Core 0.3.0. Adding Core 0.2.1 directly can load two different copies of Core, so classes with the same name can have different identities. Install Web alone if it exposes all the APIs you use.

The current development workspace releases the packages together with exact internal pins. The checker follows each version's declared dependencies. Gameplay alone has no Core version requirement.

[Installation](npm.md) · [Package responsibilities](specs/packages.md) · [Publication and registry data](npm-publishing.md)
