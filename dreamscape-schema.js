/* JSON Schema v1 for the scene graph consumed by Dreamscape. */
window.DREAMSCAPE_SCENE_GRAPH_SCHEMA = {
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://stellar.local/schemas/dreamscape-scene-graph-v1.json",
  "title": "STELLAR Dreamscape Scene Graph",
  "description": "Backward-compatible scene graph consumed by the existing STELLAR Three.js renderer.",
  "type": "object",
  "required": [
    "scenes"
  ],
  "properties": {
    "scenes": {
      "type": "array",
      "minItems": 1,
      "maxItems": 100,
      "items": {
        "type": "object",
        "required": [
          "id",
          "title"
        ],
        "properties": {
          "id": {
            "type": "string",
            "minLength": 1,
            "maxLength": 120
          },
          "order": {
            "type": "integer"
          },
          "title": {
            "type": "string",
            "minLength": 1,
            "maxLength": 240
          },
          "description": {
            "type": "string",
            "maxLength": 6000
          },
          "location": {
            "type": [
              "string",
              "null"
            ],
            "maxLength": 240
          },
          "dimensions": {
            "$ref": "#/$defs/vector3"
          },
          "actions": {
            "type": "array",
            "maxItems": 200,
            "items": {
              "type": "string",
              "maxLength": 500
            }
          },
          "characters": {
            "type": "array",
            "maxItems": 200,
            "items": {
              "type": "string",
              "maxLength": 500
            }
          },
          "objects": {
            "type": "array",
            "maxItems": 200,
            "items": {
              "type": "string",
              "maxLength": 500
            }
          },
          "characterPlacements": {
            "type": "array",
            "maxItems": 300,
            "items": {
              "$ref": "#/$defs/placement"
            }
          },
          "objectPlacements": {
            "type": "array",
            "maxItems": 300,
            "items": {
              "$ref": "#/$defs/placement"
            }
          },
          "spatialRelations": {
            "type": "array",
            "maxItems": 500,
            "items": {
              "type": "object",
              "required": [
                "from",
                "relation",
                "to"
              ],
              "properties": {
                "from": {
                  "type": "string",
                  "minLength": 1,
                  "maxLength": 240
                },
                "to": {
                  "type": "string",
                  "minLength": 1,
                  "maxLength": 240
                },
                "relation": {
                  "type": "string",
                  "enum": [
                    "inside",
                    "next_to",
                    "opposite",
                    "behind",
                    "in_front_of",
                    "above",
                    "below",
                    "left_of",
                    "right_of",
                    "connected_to",
                    "visible_from"
                  ]
                },
                "confidence": {
                  "type": "number",
                  "minimum": 0,
                  "maximum": 1
                }
              },
              "additionalProperties": true
            }
          },
          "camera": {
            "type": "object",
            "properties": {
              "position": {
                "$ref": "#/$defs/vector3"
              },
              "target": {
                "$ref": "#/$defs/vector3"
              }
            },
            "additionalProperties": true
          }
        },
        "additionalProperties": true
      }
    },
    "locations": {
      "$ref": "#/$defs/namedEntities"
    },
    "characters": {
      "$ref": "#/$defs/namedEntities"
    },
    "objects": {
      "$ref": "#/$defs/namedEntities"
    },
    "events": {
      "type": "array",
      "maxItems": 500,
      "items": {
        "type": "object",
        "required": [
          "description"
        ],
        "properties": {
          "order": {
            "type": "integer"
          },
          "description": {
            "type": "string",
            "minLength": 1,
            "maxLength": 2000
          },
          "actor": {
            "type": [
              "string",
              "null"
            ],
            "maxLength": 240
          },
          "location": {
            "type": [
              "string",
              "null"
            ],
            "maxLength": 240
          }
        },
        "additionalProperties": true
      }
    },
    "unknowns": {
      "type": "array",
      "maxItems": 200,
      "items": {
        "type": "string",
        "minLength": 1,
        "maxLength": 1000
      }
    },
    "provenance": {
      "type": "object",
      "properties": {
        "userFacts": {
          "type": "array",
          "maxItems": 500
        },
        "inferences": {
          "type": "array",
          "maxItems": 500
        },
        "sourceDreamIds": {
          "type": "array",
          "maxItems": 500,
          "items": {
            "type": "string"
          }
        }
      },
      "additionalProperties": true
    },
    "worldStyle": {
      "type": "object",
      "properties": {
        "mood": {
          "type": [
            "string",
            "null"
          ]
        },
        "palette": {
          "type": "array",
          "maxItems": 32
        },
        "lighting": {
          "type": [
            "string",
            "null"
          ]
        },
        "visualNotes": {
          "type": "array",
          "maxItems": 100,
          "items": {
            "type": "string",
            "maxLength": 1000
          }
        }
      },
      "additionalProperties": true
    }
  },
  "additionalProperties": true,
  "$defs": {
    "vector3": {
      "type": "array",
      "minItems": 3,
      "maxItems": 3,
      "items": {
        "type": [
          "number",
          "null"
        ],
        "minimum": -1000,
        "maximum": 1000
      }
    },
    "placement": {
      "type": "object",
      "required": [
        "name"
      ],
      "properties": {
        "name": {
          "type": "string",
          "minLength": 1,
          "maxLength": 240
        },
        "position": {
          "$ref": "#/$defs/vector3"
        },
        "dimensions": {
          "$ref": "#/$defs/vector3"
        },
        "confidence": {
          "type": "number",
          "minimum": 0,
          "maximum": 1
        }
      },
      "additionalProperties": true
    },
    "namedEntities": {
      "type": "array",
      "maxItems": 500,
      "items": {
        "type": "object",
        "required": [
          "name"
        ],
        "properties": {
          "name": {
            "type": "string",
            "minLength": 1,
            "maxLength": 240
          },
          "position": {
            "$ref": "#/$defs/vector3"
          },
          "dimensions": {
            "$ref": "#/$defs/vector3"
          },
          "confidence": {
            "type": "number",
            "minimum": 0,
            "maximum": 1
          }
        },
        "additionalProperties": true
      }
    }
  }
};
