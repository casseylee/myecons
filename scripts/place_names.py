"""One spelling for every district, whatever the source file calls it.

DOSM, the Ministry of Education and the police spell some districts differently, and the
spelling can change from one survey year to the next, which would split a district's series
in two. Names follow DOSM's district population file. Only spellings of the same place are
listed here: education offices or police districts that cover a different area from the
administrative district keep their own names.
"""
import pandas as pd

ALIASES = {
    "Kedah": {"Bandar Bharu": "Bandar Baharu"},
    "Kelantan": {"Pasir Putih": "Pasir Puteh"},
    "Johor": {"Nusajaya": "Iskandar Puteri"},  # police district, renamed
    "Pahang": {"Cameron Highland": "Cameron Highlands", "Kuala Lipis": "Lipis"},
    "Perak": {"Larut & Matang": "Larut dan Matang", "Larut Dan Matang": "Larut dan Matang",
              "Larut/Matang/Selama": "Larut Matang & Selama", "Manjung (Dinding)": "Manjung"},
    "Perlis": {"Jpn Perlis": "Perlis"},
    "Pulau Pinang": {"S.P. Selatan": "Seberang Perai Selatan", "S.P.Selatan": "Seberang Perai Selatan",
                     "S.P. Tengah": "Seberang Perai Tengah", "S.P.Tengah": "Seberang Perai Tengah",
                     "S.P. Utara": "Seberang Perai Utara", "S.P.Utara": "Seberang Perai Utara"},
    "Sarawak": {"Lubok antu": "Lubok Antu", "Tanjong Manis": "Tanjung Manis", "Pantau": "Pantu", "Meradong": "Maradong"},
    "Selangor": {"Hulu Langat": "Ulu Langat", "Hulu Selangor": "Ulu Selangor", "Sg. Buloh": "Sungai Buloh"},
    "Terengganu": {"Hulu": "Hulu Terengganu"},
    "W.P. Kuala Lumpur": {"Bangsar/Pudu": "Bangsar Pudu"},
    "W.P. Labuan": {"Jpwp Labuan": "W.P. Labuan"},
    "W.P. Putrajaya": {"Jpwp Putrajaya": "W.P. Putrajaya"},
}


def clean_district(state, district):
    return ALIASES.get(state, {}).get(district, district)


def clean_districts(df):
    """Return df with its district column respelled."""
    df = df.copy()
    df["district"] = [clean_district(s, d) for s, d in zip(df["state"].astype(str), df["district"].astype(str))]
    return df


def clean_geo(geo):
    """The same for a 'State|District' key."""
    if not isinstance(geo, str) or "|" not in geo:
        return geo
    s, d = geo.split("|", 1)
    return f"{s}|{clean_district(s, d)}"


def is_supra(df):
    """Rows for output that DOSM does not assign to any district (offshore oil and gas)."""
    return df["district"].eq("Supra") if "district" in df else pd.Series(False, index=df.index)
