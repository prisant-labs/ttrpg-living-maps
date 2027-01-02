# Doorway lighting

All five source files are [Poly Haven CC0 assets](https://polyhaven.com/license). [Overcast Soil Pure Sky](https://polyhaven.com/a/overcast_soil_puresky) by Sergej Majboroda and Jarod Guest supplies diffuse daylight. [Venice Sunset](https://polyhaven.com/a/venice_sunset) by Greg Zaal supplies low sun. [Rust Coarse 01](https://polyhaven.com/a/rust_coarse_01) by Dimitrios Savva and Rico Cilliers supplies colour, GL normals and roughness for 2.2 metre repeats. These are lighting and material samples only. The sky photograph is never drawn behind a map.

Use the named 1K HDR and 1K JPG files in [sources.json](sources.json) with Python, OpenCV and NumPy. Run `python build.py path-to-inputs` in this directory. Output is RGBA half-float linear light at 128 × 64 or RGBA8 at 128 × 128. Only diffuse colour is sRGB. Keep original inputs and their hashes when comparing changes.
