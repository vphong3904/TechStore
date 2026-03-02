const swaggerJsdoc = require("swagger-jsdoc");

const options = {
  definition: {
    openapi: "3.0.3",
    info: {
      title: "TechStore API",
      version: "1.0.0",
      description: "RESTful API cho nền tảng thương mại điện tử TechStore",
    },
    servers: [
      {
        url: "http://localhost:3000/api/v1",
        description: "Local dev server",
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
          description: "Paste accessToken nhận được sau khi login vào đây",
        },
      },
      schemas: {
        ErrorResponse: {
          type: "object",
          properties: {
            success: { type: "boolean", example: false },
            error: {
              type: "object",
              properties: {
                code:    { type: "string", example: "INVALID_CREDENTIALS" },
                message: { type: "string", example: "Email hoặc mật khẩu không đúng" },
              },
            },
          },
        },
      },
    },
  },
  // đọc JSDoc comment từ tất cả file routes
  apis: ["./src/routes/*.js"],
};

const swaggerSpec = swaggerJsdoc(options);

module.exports = swaggerSpec;