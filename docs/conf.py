"""Sphinx configuration for the ANet Card PCB documentation."""

project = "ANet Card PCB"
author = "ANet Research"
copyright = "2026, ANet Research"
release = "R15"

extensions = []
templates_path = []
exclude_patterns = ["_build"]
language = "zh_CN"

html_theme = "sphinx_rtd_theme"
html_title = "ANet Card PCB"
html_static_path = ["_static"]
html_theme_options = {
    "navigation_depth": 3,
    "collapse_navigation": False,
}
