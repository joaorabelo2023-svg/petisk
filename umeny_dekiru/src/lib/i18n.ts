import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

// Traduções em português
const pt = {
  translation: {
    // Navegação
    nav: {
      home: 'Início',
      menu: 'Ementa',
      cart: 'Carrinho',
      admin: 'Painel do Admin',
      logout: 'Sair',
      closeMenu: 'Fechar menu',
      openMenu: 'Abrir menu'
    },
    // Home
    home: {
      hero: {
        title: 'Petisk',
        subtitle: 'O melhor da culinária japonesa com receitas tradicionais e fusão',
        cta: 'Ver Ementa'
      },
      status: {
        open: 'Aberto',
        closed: 'Fechado',
        loading: 'Carregando...',
        receivingOrders: 'e recebendo pedidos',
        pickupOnly: 'apenas para retirada no balcão',
        atTheMoment: 'no momento'
      },
      categories: {
        all: 'Todas as categorias',
        noProducts: 'Nenhum produto encontrado'
      },
      loading: 'Carregando produtos...',
      error: 'Falha ao carregar produtos.'
    },
    // Produtos
    products: {
      addToCart: 'Adicionar ao Carrinho',
      outOfStock: 'Fora de estoque',
      price: 'Preço',
      description: 'Descrição',
      // Traduções dos nomes dos produtos
      names: {
        'Combo TRIO PERFEITO': 'Combo TRIO PERFEITO',
        'Combo QUARTETO FANTÁSTICO': 'Combo QUARTETO FANTÁSTICO',
        'Combo TRIBO COMPLETA': 'Combo TRIBO COMPLETA',
        'Combo FESTA DA ZONA': 'Combo FESTA DA ZONA',
        'Combo A DOIS': 'Combo A DOIS',
        'VIBRA CLÁSSICA': 'VIBRA CLÁSSICA',
        'TUDO EM UM': 'TUDO EM UM',
        'LEVE & SABOROSO': 'LEVE & SABOROSO',
        'RITMO LEVE': 'RITMO LEVE',
        'Dose Individual': 'Dose Individual',
        'O Clássico 10': 'O Clássico 10'
      },
      // Traduções das descrições dos produtos
      descriptions: {
        'Para 3 Pessoas': 'Para 3 Pessoas',
        'Para 6 Pessoas': 'Para 6 Pessoas',
        'Para 5 Pessoas': 'Para 5 Pessoas',
        'Para 2 Pessoas': 'Para 2 Pessoas',
        'A dose perfeita com 6 salgados para a sua fome. 6 salgados à sua escolha': 'A dose perfeita com 6 salgados para a sua fome. 6 salgados à sua escolha',
        'A escolha perfeita com 10 Salgados para partilhar ou para quem tem fome': 'A escolha perfeita com 10 Salgados para partilhar ou para quem tem fome'
      },
      // Traduções das categorias
      categories: {
        'Combo Inteligente': 'Combo Inteligente',
        'Açai': 'Açaí',
        'Salgado': 'Salgado',
        'Savory': 'Salgado'
      }
    },
    // Carrinho
    cart: {
      title: 'Carrinho',
      empty: 'Seu carrinho está vazio',
      total: 'Total',
      checkout: 'Finalizar Pedido',
      remove: 'Remover',
      quantity: 'Quantidade'
    },
    // Checkout
    checkout: {
      title: 'Finalizar Pedido',
      customerInfo: 'Informações do Cliente',
      name: 'Nome',
      phone: 'Telefone',
      address: 'Endereço',
      deliveryFee: 'Taxa de Entrega',
      subtotal: 'Subtotal',
      total: 'Total',
      placeOrder: 'Fazer Pedido',
      loading: 'Processando...',
      orderSummary: 'Resumo do Pedido',
      paymentMethod: 'Método de Pagamento',
      cardNumber: 'Número do Cartão',
      expiryDate: 'Data de Validade',
      cvv: 'CVV',
      payNow: 'Pagar Agora',
      processingPayment: 'Processando Pagamento...',
      paymentSuccess: 'Pagamento Realizado com Sucesso!',
      paymentError: 'Erro no Pagamento'
    },
    // Pedido Confirmado
    orderConfirmed: {
      title: 'Pedido Confirmado!',
      message: 'Seu pedido foi recebido e está sendo preparado.',
      orderNumber: 'Número do Pedido',
      estimatedTime: 'Tempo Estimado',
      thankYou: 'Obrigado pela preferência!',
      orderDetails: 'Detalhes do Pedido',
      deliveryAddress: 'Endereço de Entrega',
      contactInfo: 'Informações de Contato'
    },
    // Footer
    footer: {
      rights: 'Todos os direitos reservados',
      contact: 'Contato',
      about: 'Sobre nós'
    },
    // Admin
    admin: {
      dashboard: 'Painel',
      products: 'Produtos',
      orders: 'Pedidos',
      kitchen: 'Cozinha',
      login: 'Entrar',
      email: 'Email',
      password: 'Senha',
      submit: 'Enviar',
      // Dashboard
      totalOrders: 'Total de Pedidos',
      totalRevenue: 'Receita Total',
      todayOrders: 'Pedidos de Hoje',
      todayRevenue: 'Receita de Hoje',
      recentOrders: 'Pedidos Recentes',
      orderStatus: 'Status do Pedido',
      customerName: 'Nome do Cliente',
      orderTime: 'Hora do Pedido',
      orderTotal: 'Total do Pedido',
      actions: 'Ações',
      viewDetails: 'Ver Detalhes',
      markAsReady: 'Marcar como Pronto',
      markAsDelivered: 'Marcar como Entregue',
      // Products
      addProduct: 'Adicionar Produto',
      editProduct: 'Editar Produto',
      productName: 'Nome do Produto',
      productPrice: 'Preço do Produto',
      productCategory: 'Categoria do Produto',
      productDescription: 'Descrição do Produto',
      productImage: 'Imagem do Produto',
      productActive: 'Produto Ativo',
      save: 'Salvar',
      cancel: 'Cancelar',
      delete: 'Excluir',
      // Product messages
      categoryAdded: 'Categoria adicionada',
      categoryExists: 'Categoria já existe',
      productSaved: 'Produto salvo',
      productDeleted: 'Produto excluído',
      productDuplicated: 'Produto duplicado',
      imageUploaded: 'Imagem enviada',
      bulkEditSaved: 'Edição em massa salva',
      categoryOrderSaved: 'Ordem das categorias salva',
      productOrderSaved: 'Ordem dos produtos salva',
      hide: 'Ocultar',
      show: 'Mostrar',
      duplicate: 'Duplicar',
      edit: 'Editar',
      uploadImage: 'Enviar Imagem',
      addCategory: 'Adicionar Categoria',
      categoryName: 'Nome da Categoria',
      bulkEdit: 'Edição em Massa',
      selectProducts: 'Selecionar Produtos',
      price: 'Preço',
      category: 'Categoria',
      description: 'Descrição',
      active: 'Ativo',
      inactive: 'Inativo',
      // Form labels
      image: 'Imagem',
      flavors: 'Sabores',
      addFlavor: 'Adicionar Sabor',
      removeFlavor: 'Remover Sabor',
      pizzaPrices: 'Preços da Pizza',
      small: 'Pequena',
      large: 'Grande',
      // Messages
      confirmDelete: 'Tem certeza que deseja excluir este produto?',
      confirmBulkDelete: 'Tem certeza que deseja excluir os produtos selecionados?',
      loading: 'Carregando...',
      saving: 'Salvando...',
      deleting: 'Excluindo...',
      uploading: 'Enviando...',
      error: 'Erro',
      success: 'Sucesso',
      warning: 'Aviso',
      info: 'Informação',
      // Kitchen Display
      kitchenOrders: 'Pedidos da Cozinha',
      orderNumber: 'Número do Pedido',
      tableNumber: 'Número da Mesa',
      orderItems: 'Itens do Pedido',
      specialInstructions: 'Instruções Especiais',
      readyForPickup: 'Pronto para Retirada',
      // Login
      adminLogin: 'Login do Administrador',
      invalidCredentials: 'Credenciais inválidas',
      loginSuccess: 'Login realizado com sucesso',
      // Dashboard específico
      sales: 'Vendas',
      promotions: 'Promoções',
      tables: 'Mesas',
      delivery: 'Entrega',
      takeaway: 'Retirada',
      all: 'Todos',
      waiting: 'Aguardando',
      paymentConfirmed: 'Pagamento Confirmado',
      inPreparation: 'Em Preparação',
      inTransit: 'Em Trânsito',
      delivered: 'Entregue',
      cancelled: 'Cancelado',
      deliveryRequested: 'Entrega Solicitada',
      deliveryError: 'Erro na Entrega',
      paymentPending: 'Pagamento Pendente',
      // Status messages
      repassTaxActivated: 'Repassar taxa ativado',
      repassTaxDeactivated: 'Repassar taxa desativado',
      orderStatusChanged: 'Estado alterado para:',
      orderMarkedForDeliveryPayment: 'Pedido marcado para pagamento na entrega e enviado para preparação!',
      orderMarkedAsDelivered: 'Pedido marcado como entregue!',
      customerPhoneNotAvailable: 'Telemóvel do cliente não disponível.',
      // Promotions
      specialPromotion: 'Promoção Especial',
      validUntil: 'Válida até',
      addPromotion: 'Adicionar Promoção',
      promotionTitle: 'Título da Promoção',
      discount: 'Desconto',
      discountType: 'Tipo de Desconto',
      value: 'Valor',
      percentage: 'Percentual',
      validUntilDate: 'Válida até',
      deletePromotionConfirm: 'Tem certeza que deseja excluir esta promoção?',
      // WhatsApp messages
      orderAccepted: 'Seu pedido foi aceito e estamos aguardando a confirmação do pagamento.',
      orderSummary: 'Resumo do pedido:',
      total: 'Total:',
      paymentConfirmedMsg: 'Pagamento confirmado! Seu pedido será preparado em breve.',
      orderInPreparation: 'Seu pedido está sendo preparado na cozinha.',
      orderReady: 'Seu pedido está pronto para retirada ou entrega!',
      orderInTransit: 'Seu pedido saiu para entrega. Aguarde!',
      orderDelivered: 'Seu pedido foi entregue. Bom apetite!',
      orderInProgress: 'Seu pedido está em andamento.',
      contactWhatsApp: 'Se tiver dúvidas, fale conosco pelo WhatsApp +351 21 402 1709.',
      orderCancelled: '⚠️ Lamentamos, mas o seu pedido foi cancelado pelo restaurante.',
      cancellationReason: 'Motivo do cancelamento:',
      orderDeliveredTo: 'O seu pedido foi entregue a:',
      thanksForChoosing: 'Obrigado por escolher Café Carioca!'
    },
    // Delivery Menu
    delivery: {
      title: 'Cardápio de Entrega',
      deliveryFee: 'Taxa de Entrega',
      minOrder: 'Pedido Mínimo',
      estimatedTime: 'Tempo Estimado',
      addToCart: 'Adicionar ao Carrinho',
      outOfStock: 'Fora de estoque'
    },
    // Dine In Menu
    dineIn: {
      title: 'Cardápio do Restaurante',
      tableNumber: 'Mesa',
      orderItems: 'Itens do Pedido',
      total: 'Total',
      placeOrder: 'Fazer Pedido',
      addToOrder: 'Adicionar ao Pedido'
    },
    // Kitchen Display
    kitchen: {
      title: 'Display da Cozinha',
      newOrders: 'Aguardando',
      accepted: 'Aceite',
      paymentConfirmed: 'Pagamento Confirmado',
      inProgress: 'Em preparação',
      ready: 'Pronto',
      orderDetails: 'Detalhes do Pedido',
      startPreparation: 'Iniciar Preparo',
      markAsReady: 'Marcar como Pronto'
    },
    // Common
    common: {
      loading: 'Carregando...',
      error: 'Erro',
      success: 'Sucesso',
      confirm: 'Confirmar',
      cancel: 'Cancelar',
      save: 'Salvar',
      edit: 'Editar',
      delete: 'Excluir',
      back: 'Voltar',
      next: 'Próximo',
      previous: 'Anterior',
      close: 'Fechar',
      open: 'Abrir',
      yes: 'Sim',
      no: 'Não',
      all: 'Todos',
      none: 'Nenhum',
      search: 'Pesquisar',
      filter: 'Filtrar',
      sort: 'Ordenar',
      refresh: 'Atualizar',
      export: 'Exportar',
      import: 'Importar',
      download: 'Baixar',
      upload: 'Enviar',
      required: 'Obrigatório',
      retirada: 'Retirada'
    }
  }
};

// Traduções em inglês
const en = {
  translation: {
    // Navigation
    nav: {
      home: 'Home',
      menu: 'Menu',
      cart: 'Cart',
      admin: 'Admin Panel',
      logout: 'Logout',
      closeMenu: 'Close menu',
      openMenu: 'Open menu'
    },
    // Home
    home: {
      hero: {
        title: 'Petisk',
        subtitle: 'The best of Japanese cuisine with traditional and fusion recipes',
        cta: 'View Menu'
      },
      status: {
        open: 'Open',
        closed: 'Closed',
        loading: 'Loading...',
        receivingOrders: 'and receiving orders',
        pickupOnly: 'pickup only at counter',
        atTheMoment: 'at the moment'
      },
      categories: {
        all: 'All categories',
        noProducts: 'No products found'
      },
      loading: 'Loading products...',
      error: 'Failed to load products.'
    },
    // Products
    products: {
      addToCart: 'Add to Cart',
      outOfStock: 'Out of stock',
      price: 'Price',
      description: 'Description',
      // Product name translations
      names: {
        'Combo TRIO PERFEITO': 'Perfect TRIO Combo',
        'Combo QUARTETO FANTÁSTICO': 'Fantastic QUARTET Combo',
        'Combo TRIBO COMPLETA': 'Complete TRIBE Combo',
        'Combo FESTA DA ZONA': 'ZONE PARTY Combo',
        'Combo A DOIS': 'Combo FOR TWO',
        'VIBRA CLÁSSICA': 'CLASSIC VIBE',
        'TUDO EM UM': 'ALL IN ONE',
        'LEVE & SABOROSO': 'LIGHT & TASTY',
        'RITMO LEVE': 'LIGHT RHYTHM',
        'Dose Individual': 'Individual Dose',
        'O Clássico 10': 'The Classic 10'
      },
      // Product description translations
      descriptions: {
        'Para 3 Pessoas': 'For 3 People',
        'Para 6 Pessoas': 'For 6 People',
        'Para 5 Pessoas': 'For 5 People',
        'Para 2 Pessoas': 'For 2 People',
        'A dose perfeita com 6 salgados para a sua fome. 6 salgados à sua escolha': 'The perfect dose with 6 savory items for your hunger. 6 savory items of your choice',
        'A escolha perfeita com 10 Salgados para partilhar ou para quem tem fome': 'The perfect choice with 10 Savory items to share or for those who are hungry'
      },
      // Category translations
      categories: {
        'Combo Inteligente': 'Smart Combo',
        'Açai': 'Açaí',
        'Salgado': 'Savory',
        'Savory': 'Savory'
      }
    },
    // Cart
    cart: {
      title: 'Cart',
      empty: 'Your cart is empty',
      total: 'Total',
      checkout: 'Checkout',
      remove: 'Remove',
      quantity: 'Quantity'
    },
    // Checkout
    checkout: {
      title: 'Checkout',
      customerInfo: 'Customer Information',
      name: 'Name',
      phone: 'Phone',
      address: 'Address',
      deliveryFee: 'Delivery Fee',
      subtotal: 'Subtotal',
      total: 'Total',
      placeOrder: 'Place Order',
      loading: 'Processing...',
      orderSummary: 'Order Summary',
      paymentMethod: 'Payment Method',
      cardNumber: 'Card Number',
      expiryDate: 'Expiry Date',
      cvv: 'CVV',
      payNow: 'Pay Now',
      processingPayment: 'Processing Payment...',
      paymentSuccess: 'Payment Successful!',
      paymentError: 'Payment Error'
    },
    // Order Confirmed
    orderConfirmed: {
      title: 'Order Confirmed!',
      message: 'Your order has been received and is being prepared.',
      orderNumber: 'Order Number',
      estimatedTime: 'Estimated Time',
      thankYou: 'Thank you for your preference!',
      orderDetails: 'Order Details',
      deliveryAddress: 'Delivery Address',
      contactInfo: 'Contact Information'
    },
    // Footer
    footer: {
      rights: 'All rights reserved',
      contact: 'Contact',
      about: 'About us'
    },
    // Admin
    admin: {
      dashboard: 'Dashboard',
      products: 'Products',
      orders: 'Orders',
      kitchen: 'Kitchen',
      login: 'Login',
      email: 'Email',
      password: 'Password',
      submit: 'Submit',
      // Dashboard
      totalOrders: 'Total Orders',
      totalRevenue: 'Total Revenue',
      todayOrders: 'Today\'s Orders',
      todayRevenue: 'Today\'s Revenue',
      recentOrders: 'Recent Orders',
      orderStatus: 'Order Status',
      customerName: 'Customer Name',
      orderTime: 'Order Time',
      orderTotal: 'Order Total',
      actions: 'Actions',
      viewDetails: 'View Details',
      markAsReady: 'Mark as Ready',
      markAsDelivered: 'Mark as Delivered',
      // Products
      addProduct: 'Add Product',
      editProduct: 'Edit Product',
      productName: 'Product Name',
      productPrice: 'Product Price',
      productCategory: 'Product Category',
      productDescription: 'Product Description',
      productImage: 'Product Image',
      productActive: 'Product Active',
      save: 'Save',
      cancel: 'Cancel',
      delete: 'Delete',
      // Product messages
      categoryAdded: 'Category added',
      categoryExists: 'Category already exists',
      productSaved: 'Product saved',
      productDeleted: 'Product deleted',
      productDuplicated: 'Product duplicated',
      imageUploaded: 'Image uploaded',
      bulkEditSaved: 'Bulk edit saved',
      categoryOrderSaved: 'Category order saved',
      productOrderSaved: 'Product order saved',
      hide: 'Hide',
      show: 'Show',
      duplicate: 'Duplicate',
      edit: 'Edit',
      uploadImage: 'Upload Image',
      addCategory: 'Add Category',
      categoryName: 'Category Name',
      bulkEdit: 'Bulk Edit',
      selectProducts: 'Select Products',
      price: 'Price',
      category: 'Category',
      description: 'Description',
      active: 'Active',
      inactive: 'Inactive',
      // Form labels
      name: 'Name',
      image: 'Image',
      flavors: 'Flavors',
      addFlavor: 'Add Flavor',
      removeFlavor: 'Remove Flavor',
      pizzaPrices: 'Pizza Prices',
      small: 'Small',
      large: 'Large',
      // Messages
      confirmDelete: 'Are you sure you want to delete this product?',
      confirmBulkDelete: 'Are you sure you want to delete the selected products?',
      loading: 'Loading...',
      saving: 'Saving...',
      deleting: 'Deleting...',
      uploading: 'Uploading...',
      error: 'Error',
      success: 'Success',
      warning: 'Warning',
      info: 'Info',
      // Kitchen Display
      kitchenOrders: 'Kitchen Orders',
      orderNumber: 'Order Number',
      tableNumber: 'Table Number',
      orderItems: 'Order Items',
      specialInstructions: 'Special Instructions',
      readyForPickup: 'Ready for Pickup',
      // Login
      adminLogin: 'Admin Login',
      invalidCredentials: 'Invalid credentials',
      loginSuccess: 'Login successful',
      // Dashboard específico
      sales: 'Sales',
      promotions: 'Promotions',
      tables: 'Tables',
      delivery: 'Delivery',
      takeaway: 'Takeaway',
      all: 'All',
      waiting: 'Waiting',
      paymentConfirmed: 'Payment Confirmed',
      inPreparation: 'In Preparation',
      inTransit: 'In Transit',
      delivered: 'Delivered',
      cancelled: 'Cancelled',
      deliveryRequested: 'Delivery Requested',
      deliveryError: 'Delivery Error',
      paymentPending: 'Payment Pending',
      // Status messages
      repassTaxActivated: 'Tax pass-through activated',
      repassTaxDeactivated: 'Tax pass-through deactivated',
      orderStatusChanged: 'Status changed to:',
      orderMarkedForDeliveryPayment: 'Order marked for payment on delivery and sent for preparation!',
      orderMarkedAsDelivered: 'Order marked as delivered!',
      customerPhoneNotAvailable: 'Customer phone not available.',
      // Promotions
      specialPromotion: 'Special Promotion',
      validUntil: 'Valid until',
      addPromotion: 'Add Promotion',
      promotionTitle: 'Promotion Title',
      discount: 'Discount',
      discountType: 'Discount Type',
      value: 'Value',
      percentage: 'Percentage',
      validUntilDate: 'Valid until',
      deletePromotionConfirm: 'Are you sure you want to delete this promotion?',
      // WhatsApp messages
      orderAccepted: 'Your order has been accepted and we are waiting for payment confirmation.',
      orderSummary: 'Order summary:',
      total: 'Total:',
      paymentConfirmedMsg: 'Payment confirmed! Your order will be prepared soon.',
      orderInPreparation: 'Your order is being prepared in the kitchen.',
      orderReady: 'Your order is ready for pickup or delivery!',
      orderInTransit: 'Your order is out for delivery. Please wait!',
      orderDelivered: 'Your order has been delivered. Enjoy your meal!',
      orderInProgress: 'Your order is in progress.',
      contactWhatsApp: 'If you have any questions, contact us on WhatsApp +351 21 402 1709.',
      orderCancelled: '⚠️ We\'re sorry, but your order has been cancelled by the restaurant.',
      cancellationReason: 'Cancellation reason:',
      orderDeliveredTo: 'Your order was delivered to:',
      thanksForChoosing: 'Thank you for choosing Café Carioca!'
    },
    // Delivery Menu
    delivery: {
      title: 'Delivery Menu',
      deliveryFee: 'Delivery Fee',
      minOrder: 'Minimum Order',
      estimatedTime: 'Estimated Time',
      addToCart: 'Add to Cart',
      outOfStock: 'Out of stock'
    },
    // Dine In Menu
    dineIn: {
      title: 'Restaurant Menu',
      tableNumber: 'Table',
      orderItems: 'Order Items',
      total: 'Total',
      placeOrder: 'Place Order',
      addToOrder: 'Add to Order'
    },
    // Kitchen Display
    kitchen: {
      title: 'Kitchen Display',
      newOrders: 'Waiting',
      accepted: 'Accepted',
      paymentConfirmed: 'Payment Confirmed',
      inProgress: 'In Preparation',
      ready: 'Ready',
      orderDetails: 'Order Details',
      startPreparation: 'Start Preparation',
      markAsReady: 'Mark as Ready'
    },
    // Common
    common: {
      loading: 'Loading...',
      error: 'Error',
      success: 'Success',
      confirm: 'Confirm',
      cancel: 'Cancel',
      save: 'Save',
      edit: 'Edit',
      delete: 'Delete',
      back: 'Back',
      next: 'Next',
      previous: 'Previous',
      close: 'Close',
      open: 'Open',
      yes: 'Yes',
      no: 'No',
      all: 'All',
      none: 'None',
      search: 'Search',
      filter: 'Filter',
      sort: 'Sort',
      refresh: 'Refresh',
      export: 'Export',
      import: 'Import',
      download: 'Download',
      upload: 'Upload',
      required: 'Required',
      pickup: 'Pickup'
    }
  }
};

// Inicialização do i18n
i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      pt,
      en
    },
    fallbackLng: 'pt',
    debug: process.env.NODE_ENV === 'development',
    interpolation: {
      escapeValue: false
    },
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage']
    },
    react: {
      useSuspense: false
    }
  }).then(() => {
    console.log('i18n inicializado com sucesso');
    console.log('Idioma atual:', i18n.language);
    console.log('Idiomas disponíveis:', i18n.languages);
  }).catch((error) => {
    console.error('Erro ao inicializar i18n:', error);
  });

export default i18n; 
