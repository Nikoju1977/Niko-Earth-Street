# Pasadena measured stadium — alternative to Berlin
Source: [Innerscene public E57](https://www.innerscene.com/tools/library/3d-parts/bowl-stadium-in-pasadena-aerial-lidar-e57-477cc1ec), USGS 3DEP project CA_LosAngeles_1_B23, colors from USDA FSA NAIP. US federal government work, public domain in the US; rights outside the US may differ. The E57 is not the Berlin Olympiastadion. No claim is made about trademark rights or interior survey accuracy.

The GitHub workflow downloads the E57, checks its signature, reduces measured samples to a bounded colored mesh and validates the GLB with the existing importer. The conversion uses 2.5D triangulation, leaves large unsupported gaps open, and does not model hidden surfaces. Its report contains input/output checksums, actual counts, spacing and extents.

Download the successful workflow artifact **pasadena-measured-stadium-glb**, unzip it and import the GLB in Amis > Rave > Stadium > Importer le scan réel. Adjust rotation, elevation and scale manually. The playable floor and LED stage remain virtual. The Berlin CC BY 4.0 asset can still be imported independently. The artifact is not automatically published to the public game.
