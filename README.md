\# FarmSense 



FarmSense is a crop health monitoring system built as part of our B.Tech minor project. It uses Sentinel-2 satellite imagery and clustering algorithms to analyze farm land and give insights about crop health.



\## What it does

\- Farmer draws their farm boundary on a map

\- System fetches satellite data from Google Earth Engine

\- Spectral indices (NDVI, NDWI, SAVI, EVI) are computed

\- K-Means / GMM / K-Medoids clustering segments the land

\- Results are visualized in a dashboard



\## Tech used

\- Flask, Python

\- Google Earth Engine

\- Sentinel-2 satellite data

\- Chart.js for visualization



\## Run locally

```bash

git clone https://github.com/gargk8756-svg/Farmsense.git

cd Farmsense

pip install -r requirements.txt

python app.py

```



\## Status

Work in progress — actively being improved.



\## Team

\- Khushi Garg

\- Rahul Deb

